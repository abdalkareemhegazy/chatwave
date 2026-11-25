<?php

namespace Tests\Feature;

use App\Models\MessageReaction;
use App\Models\User;
use App\Rules\SingleEmoji;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReactionTest extends TestCase
{
    use RefreshDatabase;

    public function test_participants_can_react_and_everyone_sees_who_did(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $conversation = $this->privateConversation($me, $ann);
        $message = $this->message($conversation, $ann, 'Shipped!');

        $this->actingAs($me)->putJson("/api/messages/{$message->id}/reaction", ['emoji' => '🎉'])
            ->assertOk()
            ->assertJsonPath('message.id', $message->id)
            ->assertJsonPath('message.reactions.0.emoji', '🎉')
            ->assertJsonPath('message.reactions.0.count', 1)
            ->assertJsonPath('message.reactions.0.users.0.id', $me->id)
            ->assertJsonMissingPath('message.reactions.0.users.0.email');

        // People may react to their own messages too.
        $this->actingAs($ann)->putJson("/api/messages/{$message->id}/reaction", ['emoji' => '🎉'])
            ->assertOk()
            ->assertJsonPath('message.reactions.0.count', 2);

        $this->actingAs($ann)->getJson("/api/conversations/{$conversation->id}/messages")
            ->assertOk()
            ->assertJsonPath('messages.0.reactions.0.emoji', '🎉')
            ->assertJsonPath('messages.0.reactions.0.count', 2)
            ->assertJsonCount(2, 'messages.0.reactions.0.users');
    }

    public function test_choosing_another_emoji_replaces_your_reaction(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $message = $this->message($this->privateConversation($me, $ann), $ann);

        $this->actingAs($ann)->putJson("/api/messages/{$message->id}/reaction", ['emoji' => '👍'])->assertOk();
        $this->actingAs($me)->putJson("/api/messages/{$message->id}/reaction", ['emoji' => '👍'])->assertOk();

        $this->actingAs($me)->putJson("/api/messages/{$message->id}/reaction", ['emoji' => '❤️'])
            ->assertOk()
            ->assertJsonCount(2, 'message.reactions')
            // Oldest reaction first: Ann's thumbs up, then my heart.
            ->assertJsonPath('message.reactions.0.emoji', '👍')
            ->assertJsonPath('message.reactions.0.count', 1)
            ->assertJsonPath('message.reactions.1.emoji', '❤️')
            ->assertJsonPath('message.reactions.1.users.0.id', $me->id);

        $this->assertSame(1, MessageReaction::where('user_id', $me->id)->count());
    }

    public function test_a_reaction_can_be_removed(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $message = $this->message($this->privateConversation($me, $ann), $ann);

        $this->actingAs($me)->putJson("/api/messages/{$message->id}/reaction", ['emoji' => '😂'])->assertOk();

        $this->actingAs($me)->deleteJson("/api/messages/{$message->id}/reaction")
            ->assertOk()
            ->assertJsonCount(0, 'message.reactions');

        // Removing when there is nothing to remove is fine.
        $this->actingAs($me)->deleteJson("/api/messages/{$message->id}/reaction")->assertOk();

        $this->assertSame(0, MessageReaction::count());
    }

    public function test_only_one_emoji_is_accepted(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $message = $this->message($this->privateConversation($me, $ann), $ann);

        foreach (['', 'nice', '👍👍', '<b>', '👍 ok', str_repeat('🎉', 4)] as $notOneEmoji) {
            $this->actingAs($me)->putJson("/api/messages/{$message->id}/reaction", ['emoji' => $notOneEmoji])
                ->assertUnprocessable()
                ->assertJsonValidationErrors(['emoji']);
        }

        $this->assertSame(0, MessageReaction::count());
    }

    public function test_the_emoji_rule_knows_what_one_emoji_is(): void
    {
        // Plain, with a skin tone, joined (family, profession, flag variants), flags, keycaps.
        foreach (['👍', '❤️', '😂', '🙏🏽', '👨‍👩‍👧', '🧑🏽‍💻', '🏳️‍🌈', '❤️‍🔥', '🇯🇴', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '1️⃣', '⭐', '✅'] as $emoji) {
            $this->assertTrue(SingleEmoji::matches($emoji), "{$emoji} should count as one emoji");
        }

        foreach (['a', '1', ':)', '👍👍', '👍a', ' ', '🇯', '🏽', "\u{200D}", "\u{FE0F}"] as $other) {
            $this->assertFalse(SingleEmoji::matches($other), json_encode($other).' should not count as one emoji');
        }
    }

    public function test_people_outside_the_conversation_cannot_react_or_find_the_message(): void
    {
        [$me, $ann, $mallory] = User::factory()->count(3)->create();
        $message = $this->message($this->privateConversation($me, $ann), $ann, 'TOP SECRET');

        $this->actingAs($mallory)->putJson("/api/messages/{$message->id}/reaction", ['emoji' => '👀'])
            ->assertNotFound()
            ->assertDontSee('TOP SECRET');
        $this->actingAs($mallory)->deleteJson("/api/messages/{$message->id}/reaction")->assertNotFound();

        $this->assertSame(0, MessageReaction::count());
    }

    public function test_blocking_stops_reactions_too(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $message = $this->message($this->privateConversation($me, $ann), $ann);

        $this->actingAs($ann)->postJson("/api/users/{$me->id}/block")->assertOk();

        $this->actingAs($me)->putJson("/api/messages/{$message->id}/reaction", ['emoji' => '👍'])
            ->assertForbidden()
            ->assertJson(['message' => "You can't send messages to this person."]);
    }

    public function test_deleted_messages_cannot_be_reacted_to(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $message = $this->message($this->privateConversation($me, $ann), $ann);
        $message->delete();

        $this->actingAs($me)->putJson("/api/messages/{$message->id}/reaction", ['emoji' => '👍'])->assertNotFound();
    }
}
