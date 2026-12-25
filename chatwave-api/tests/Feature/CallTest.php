<?php

namespace Tests\Feature;

use App\Events\Signal;
use App\Models\Call;
use App\Models\Conversation;
use App\Models\Role;
use App\Models\User;
use App\Services\CallService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class CallTest extends TestCase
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

    private function ring(string $kind = 'voice'): int
    {
        return $this->actingAs($this->me)->postJson("/api/conversations/{$this->chat->id}/calls", ['kind' => $kind, 'device' => 'device-me'])
            ->assertCreated()->assertJsonPath('call.status', 'ringing')->json('call.id');
    }

    private function outcome(): array
    {
        return $this->getJson("/api/conversations/{$this->chat->id}/messages")->json('messages.0.call');
    }

    public function test_a_call_from_ringing_to_hanging_up(): void
    {
        Event::fake([Signal::class]);
        $id = $this->ring('video');
        Event::assertDispatched(Signal::class, fn (Signal $signal) => $signal->type === 'call' && $signal->data === ['call_id' => $id]);

        $this->actingAs($this->ann)->getJson('/api/calls/current')->assertJsonPath('call.id', $id)->assertJsonPath('call.side', 'callee')->assertJsonPath('call.person.id', $this->me->id);
        $this->actingAs($this->me)->getJson("/api/calls/{$id}?device=device-me")->assertJsonPath('call.is_reached', true);
        // Nothing to say before it's answered.
        $this->postJson("/api/calls/{$id}/signals", ['type' => 'offer', 'data' => ['sdp' => 'x'], 'device' => 'device-me'])->assertConflict();

        $this->actingAs($this->ann)->postJson("/api/calls/{$id}/accept", ['device' => 'device-ann'])->assertOk()->assertJsonPath('call.status', 'ongoing');
        $this->postJson("/api/calls/{$id}/accept", ['device' => 'device-two'])->assertConflict();

        $this->actingAs($this->me)->postJson("/api/calls/{$id}/signals", ['type' => 'offer', 'data' => ['sdp' => "hello\r\n"], 'device' => 'device-me'])->assertNoContent();
        $this->postJson("/api/calls/{$id}/signals", ['type' => 'offer', 'data' => ['sdp' => 'x'], 'device' => 'other-tab'])->assertConflict();
        $signal = $this->actingAs($this->ann)->getJson("/api/calls/{$id}?after=0")->assertJsonPath('signals.*.data.sdp', ["hello\r\n"])->json('signals.0.id');
        $this->getJson("/api/calls/{$id}?after={$signal}")->assertJsonCount(0, 'signals');

        $this->travel(30)->seconds();
        $this->postJson("/api/calls/{$id}/end")->assertOk()->assertJsonPath('call.status', 'ended');
        $this->postJson("/api/calls/{$id}/end")->assertOk();
        $this->assertSame(['kind' => 'video', 'outcome' => 'answered', 'seconds' => 30], $this->outcome());
        $this->assertDatabaseCount('call_signals', 0);
        $this->assertSame(1, $this->chat->messages()->count());
        $this->getJson("/api/conversations/{$this->chat->id}")->assertJsonPath('conversation.unread_count', 0);
    }

    public function test_declined_and_missed_calls(): void
    {
        $id = $this->ring();
        $this->actingAs($this->ann)->postJson("/api/calls/{$id}/end");
        $this->assertSame('declined', $this->outcome()['outcome']);

        $id = $this->ring();
        $this->postJson("/api/calls/{$id}/end");
        $this->assertSame('missed', $this->outcome()['outcome']);
        $this->actingAs($this->ann)->getJson("/api/conversations/{$this->chat->id}")->assertJsonPath('conversation.unread_count', 1);

        // Nobody answers.
        $this->ring();
        $this->travel(Call::RING_SECONDS + 1)->seconds();
        $this->actingAs($this->ann)->getJson('/api/calls/current')->assertJsonPath('call', null);
        $this->assertSame(3, $this->chat->messages()->count());
    }

    public function test_an_abandoned_call_ends(): void
    {
        $id = $this->ring();
        $this->actingAs($this->ann)->postJson("/api/calls/{$id}/accept", ['device' => 'device-ann']);
        $this->travel(20)->seconds();
        $this->getJson("/api/calls/{$id}?device=device-ann")->assertJsonPath('call.status', 'ongoing');
        $this->travel(30)->seconds();
        $this->getJson("/api/calls/{$id}?device=device-ann")->assertJsonPath('call.status', 'ended');
        $this->assertSame(['answered', 0], [$this->outcome()['outcome'], $this->outcome()['seconds']]);
    }

    public function test_closing_the_tab_hangs_up(): void
    {
        $id = $this->ring();
        $url = $this->getJson("/api/calls/{$id}?device=device-me")->json('leave_url');
        $this->app['auth']->forgetGuards();
        $this->post(str_replace("leave/{$this->me->id}", "leave/{$this->ann->id}", $url))->assertForbidden();
        $this->post($url)->assertNoContent();
        $this->assertSame('ended', Call::find($id)->status);
    }

    public function test_busy_people_get_a_missed_call(): void
    {
        $bob = User::factory()->create();
        $this->ring();
        $other = $this->privateConversation($bob, $this->ann);
        $this->actingAs($bob)->postJson("/api/conversations/{$other->id}/calls", ['kind' => 'voice', 'device' => 'device-bob'])->assertConflict();
        $this->assertSame('missed', $other->messages()->first()->data['outcome']);
        $this->actingAs($this->ann)->getJson('/api/calls/current')->assertJsonPath('call.person.id', $this->me->id);
    }

    public function test_who_may_call(): void
    {
        $id = $this->ring();
        $bob = User::factory()->create();
        $this->actingAs($bob)->getJson("/api/calls/{$id}")->assertNotFound();
        $this->postJson("/api/calls/{$id}/accept", ['device' => 'device-bob'])->assertNotFound();
        $this->postJson("/api/conversations/{$this->chat->id}/calls", ['kind' => 'voice', 'device' => 'device-bob'])->assertNotFound();
        $group = $this->groupConversation($bob, $this->me);
        $this->postJson("/api/conversations/{$group->id}/calls", ['kind' => 'voice', 'device' => 'device-bob'])->assertUnprocessable();

        Role::member()->update(['permissions' => ['calls.voice']]);
        Role::forgetCache();
        $this->actingAs($this->me->fresh())->postJson("/api/conversations/{$this->chat->id}/calls", ['kind' => 'video', 'device' => 'device-me'])->assertForbidden();
        $this->ring();

        $this->actingAs($this->ann)->postJson("/api/users/{$this->me->id}/block");
        $this->actingAs($this->me->fresh())->postJson("/api/conversations/{$this->chat->id}/calls", ['kind' => 'voice', 'device' => 'device-me'])->assertForbidden();
    }

    public function test_turn_passwords_are_made_from_the_secret(): void
    {
        config(['calls.stun' => ['stun:a'], 'calls.turn' => ['urls' => ['turn:b'], 'secret' => 'shh']]);
        [$stun, $turn] = app(CallService::class)->iceServers($this->me);
        $this->assertSame(['urls' => ['stun:a']], $stun);
        $this->assertSame(base64_encode(hash_hmac('sha1', $turn['username'], 'shh', true)), $turn['credential']);
        $this->assertStringEndsWith(":{$this->me->id}", $turn['username']);
    }
}
