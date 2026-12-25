<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\Role;
use App\Models\User;
use App\Services\ScheduledMessages;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ScheduledMessageTest extends TestCase
{
    use RefreshDatabase;

    private User $me;

    private User $ann;

    private Conversation $chat;

    protected function setUp(): void
    {
        parent::setUp();
        [$this->me, $this->ann] = User::factory()->count(2)->create()->all();
        $this->chat = $this->privateConversation($this->me, $this->ann);
    }

    private function schedule(string $body = 'Happy birthday', int $minutes = 10): int
    {
        return $this->actingAs($this->me)->postJson("/api/conversations/{$this->chat->id}/scheduled", ['body' => $body, 'send_at' => now()->addMinutes($minutes)->toISOString()])
            ->assertCreated()->json('scheduled.id');
    }

    public function test_it_is_sent_once_when_its_time_comes(): void
    {
        $this->schedule();
        $this->assertSame(0, $this->chat->messages()->count());
        app(ScheduledMessages::class)->sendDue();
        $this->assertSame(0, $this->chat->messages()->count());

        // Without a scheduler: the other person's app is enough.
        $this->travel(11)->minutes();
        $this->actingAs($this->ann)->getJson('/api/conversations')->assertJsonPath('conversations.0.last_message.body', 'Happy birthday')->assertJsonPath('conversations.0.unread_count', 1);
        app(ScheduledMessages::class)->sendDue();
        $this->assertSame(1, $this->chat->messages()->count());
        $this->actingAs($this->me)->getJson("/api/conversations/{$this->chat->id}/scheduled")->assertJsonCount(0, 'scheduled');
    }

    public function test_times_keep_their_zone(): void
    {
        $this->travelTo('2026-05-01 10:00:00');
        $this->actingAs($this->me)->postJson("/api/conversations/{$this->chat->id}/scheduled", ['body' => 'Hi', 'send_at' => '2026-05-01T15:00:00+03:00'])
            ->assertJsonPath('scheduled.send_at', '2026-05-01T12:00:00.000000Z');
    }

    public function test_change_send_now_and_cancel(): void
    {
        $id = $this->schedule();
        $this->patchJson("/api/scheduled/{$id}", ['body' => 'Changed'])->assertJsonPath('scheduled.body', 'Changed');
        $this->patchJson("/api/scheduled/{$id}", ['send_at' => now()->subHour()->toISOString()])->assertUnprocessable();
        $this->actingAs($this->ann)->deleteJson("/api/scheduled/{$id}")->assertNotFound();
        $this->getJson("/api/conversations/{$this->chat->id}/scheduled")->assertJsonCount(0, 'scheduled');
        $this->actingAs($this->me)->postJson("/api/scheduled/{$id}/send")->assertNoContent();
        $this->assertSame('Changed', $this->chat->messages()->first()->body);

        $id = $this->schedule();
        $this->deleteJson("/api/scheduled/{$id}")->assertNoContent();
        $this->travel(1)->hours();
        app(ScheduledMessages::class)->sendDue();
        $this->assertSame(1, $this->chat->messages()->count());
    }

    public function test_it_is_not_sent_past_a_block(): void
    {
        $id = $this->schedule();
        $this->actingAs($this->ann)->postJson("/api/users/{$this->me->id}/block");
        $this->travel(11)->minutes();
        $this->actingAs($this->me->fresh())->getJson("/api/conversations/{$this->chat->id}/scheduled")->assertJsonPath('scheduled.0.has_failed', true);
        $this->postJson("/api/scheduled/{$id}/send")->assertConflict();
        $this->assertSame(0, $this->chat->messages()->count());
    }

    public function test_roles(): void
    {
        Role::member()->update(['permissions' => []]);
        Role::forgetCache();
        $this->actingAs($this->me->fresh())->postJson("/api/conversations/{$this->chat->id}/scheduled", ['body' => 'Hi', 'send_at' => now()->addHour()->toISOString()])->assertForbidden();
    }
}
