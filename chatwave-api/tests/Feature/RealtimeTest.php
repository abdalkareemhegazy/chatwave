<?php

namespace Tests\Feature;

use App\Events\Signal;
use App\Models\Role;
use App\Models\User;
use App\Services\Realtime;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class RealtimeTest extends TestCase
{
    use RefreshDatabase;

    /** @return list<int>|null who heard about it, or null if nobody was told */
    private function heard(string $type, ?string $change = null): ?array
    {
        $signal = Event::dispatched(Signal::class, fn (Signal $signal) => $signal->type === $type
            && ($change === null || $signal->data['change'] === $change))->last()[0] ?? null;

        return $signal === null ? null : collect($signal->userIds)->sort()->values()->all();
    }

    public function test_changes_to_messages_signal_the_people_in_the_conversation_without_any_text(): void
    {
        [$me, $ann, $other] = User::factory()->count(3)->create();
        $conversation = $this->privateConversation($me, $ann);
        Event::fake([Signal::class]);

        $id = $this->actingAs($me)->postJson("/api/conversations/{$conversation->id}/messages", ['body' => 'top secret'])->json('message.id');
        $this->assertSame([$me->id, $ann->id], $this->heard('message', 'created'));
        $this->putJson("/api/messages/{$id}", ['body' => 'edited secret'])->assertOk();
        $this->assertSame([$me->id, $ann->id], $this->heard('message', 'edited'));
        $this->putJson("/api/messages/{$id}/reaction", ['emoji' => '👍'])->assertOk();
        $this->assertSame([$me->id, $ann->id], $this->heard('message', 'reacted'));

        Event::assertDispatched(Signal::class, fn (Signal $signal) => ! str_contains(json_encode($signal->broadcastWith()), 'secret'));

        // Being told a message changed lets participants, and only them, fetch it.
        $this->actingAs($ann)->getJson("/api/messages/{$id}")->assertOk()->assertJsonPath('message.body', 'edited secret');
        $this->actingAs($other)->getJson("/api/messages/{$id}")->assertNotFound();

        $this->actingAs($me)->deleteJson("/api/messages/{$id}")->assertOk();
        $this->assertSame([$me->id, $ann->id], $this->heard('message', 'deleted'));
        $this->actingAs($ann)->getJson("/api/messages/{$id}")->assertNotFound();
    }

    public function test_ticks_signal_the_sender_unless_read_receipts_are_off(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $conversation = $this->privateConversation($me, $ann);
        $this->message($conversation, $me);
        Event::fake([Signal::class]);

        $this->actingAs($ann)->getJson('/api/conversations');
        $this->assertSame([$me->id], $this->heard('receipts'));

        Event::fake([Signal::class]);
        $this->getJson('/api/conversations');
        $this->assertNull($this->heard('receipts'), 'Nothing new was delivered.');

        $this->postJson("/api/conversations/{$conversation->id}/read")->assertOk();
        $this->assertSame([$me->id], $this->heard('receipts'));

        $ann->update(['read_receipts' => false]);
        $this->message($conversation, $me);
        $this->getJson('/api/conversations');
        Event::fake([Signal::class]);
        $this->postJson("/api/conversations/{$conversation->id}/read")->assertOk();
        $this->assertNull($this->heard('receipts'));
    }

    public function test_typing_reaches_only_people_who_may_see_it(): void
    {
        [$me, $ann, $mallory] = User::factory()->count(3)->create();
        $conversation = $this->privateConversation($me, $ann);
        $url = "/api/conversations/{$conversation->id}/activity";
        Event::fake([Signal::class]);

        $this->actingAs($me)->postJson($url, ['activity' => 'typing'])->assertNoContent();
        $this->assertSame([$ann->id], $this->heard('activity'));
        $this->postJson($url, ['activity' => 'dancing'])->assertUnprocessable();
        $this->actingAs($mallory)->postJson($url, ['activity' => 'typing'])->assertNotFound();

        // Hidden online status hides typing too.
        $me->update(['show_online_status' => false]);
        Event::fake([Signal::class]);
        $this->actingAs($me)->postJson($url, ['activity' => 'typing'])->assertNoContent();
        $this->assertNull($this->heard('activity'));

        // As does a role without it, for the person watching.
        $me->update(['show_online_status' => true]);
        $ann->forceFill(['role_id' => Role::create(['name' => 'Quiet', 'permissions' => []])->id])->save();
        Role::forgetCache();
        $this->actingAs($me->fresh())->postJson($url, ['activity' => 'typing'])->assertNoContent();
        $this->assertNull($this->heard('activity'));

        // And a block.
        $this->actingAs($ann)->postJson("/api/users/{$me->id}/block")->assertOk();
        $this->actingAs($me)->postJson($url, ['activity' => 'typing'])->assertForbidden();
    }

    public function test_leaving_shows_you_offline_right_away(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $this->privateConversation($me, $ann);
        Event::fake([Signal::class]);

        $this->actingAs($me)->getJson('/api/auth/me');
        $this->assertSame([$ann->id], $this->heard('presence'));
        $this->actingAs($ann)->getJson('/api/conversations')->assertJsonPath('conversations.0.is_online', true);

        $this->actingAs($me)->postJson('/api/presence/leave')->assertNoContent();
        $this->actingAs($ann)->getJson('/api/conversations')->assertJsonPath('conversations.0.is_online', false);
    }

    public function test_messages_still_send_when_reverb_is_down(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $conversation = $this->privateConversation($me, $ann);
        $attempts = 0;
        Event::listen(Signal::class, function () use (&$attempts) {
            $attempts++;
            throw new \RuntimeException('Connection refused');
        });

        $url = "/api/conversations/{$conversation->id}/messages";
        $this->actingAs($me)->postJson($url, ['body' => 'one'])->assertCreated();
        $this->postJson($url, ['body' => 'two'])->assertCreated();
        // It isn't tried again right away.
        $this->assertSame(1, $attempts);
    }

    public function test_only_you_can_join_your_channel(): void
    {
        config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.key' => 'k', 'broadcasting.connections.reverb.secret' => 's', 'broadcasting.connections.reverb.app_id' => '1']);
        require base_path('routes/channels.php');
        [$me, $ann] = User::factory()->count(2)->create();

        $this->postJson('/api/broadcasting/auth', ['channel_name' => "private-user.{$me->id}", 'socket_id' => '1.1'])->assertUnauthorized();
        $this->actingAs($me)->postJson('/api/broadcasting/auth', ['channel_name' => "private-user.{$me->id}", 'socket_id' => '1.1'])->assertOk()->assertJsonStructure(['auth']);
        $this->postJson('/api/broadcasting/auth', ['channel_name' => "private-user.{$ann->id}", 'socket_id' => '1.1'])->assertForbidden();

        $this->getJson('/api/realtime')->assertOk()->assertJsonPath('enabled', true)->assertJsonPath('key', 'k')->assertJsonMissing(['s']);
        $this->assertTrue(Realtime::isConfigured());
    }
}
