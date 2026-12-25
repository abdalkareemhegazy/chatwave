<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\MessageMedia;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MessageActionTest extends TestCase
{
    use RefreshDatabase;

    private User $me;

    private User $ann;

    private User $bob;

    private Conversation $chat;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake(MessageMedia::DISK);
        [$this->me, $this->ann, $this->bob] = User::factory()->count(3)->create()->all();
        $this->chat = $this->privateConversation($this->me, $this->ann);
    }

    public function test_forwarding_copies_the_message_and_its_files(): void
    {
        $other = $this->privateConversation($this->me, $this->bob);
        $message = $this->chat->messages()->create(['sender_id' => $this->ann->id, 'type' => 'file', 'body' => 'The plan']);
        Storage::disk(MessageMedia::DISK)->put('media/a.bin', 'plan');
        $message->media()->create(['kind' => 'file', 'file_path' => 'media/a.bin', 'file_name' => 'plan.txt', 'file_size' => 4, 'mime_type' => 'text/plain']);

        $copy = $this->actingAs($this->me)->postJson("/api/messages/{$message->id}/forward", ['conversation_ids' => [$other->id]])
            ->assertCreated()
            ->assertJsonPath('messages.0.is_forwarded', true)
            ->assertJsonPath('messages.0.body', 'The plan')
            ->assertJsonPath('messages.0.sender.id', $this->me->id)
            ->json('messages.0');
        $this->actingAs($this->bob)->getJson('/api/search?q=plan.txt')->assertJsonCount(1, 'messages');

        // The original going doesn't take the copy with it.
        $this->actingAs($this->ann)->deleteJson("/api/messages/{$message->id}")->assertOk();
        $this->actingAs($this->bob)->get("/api/media/{$copy['media'][0]['id']}")->assertOk()->assertStreamedContent('plan');
    }

    public function test_forwarding_needs_to_be_allowed_in_both_chats(): void
    {
        $message = $this->message($this->chat, $this->ann);
        $foreign = $this->privateConversation($this->ann, $this->bob);

        $this->actingAs($this->me)->postJson("/api/messages/{$message->id}/forward", ['conversation_ids' => [$foreign->id]])->assertNotFound();
        $this->actingAs($this->bob)->postJson("/api/messages/{$message->id}/forward", ['conversation_ids' => [$foreign->id]])->assertNotFound();

        Role::member()->update(['permissions' => []]);
        Role::forgetCache();
        $this->actingAs($this->me->fresh())->postJson("/api/messages/{$message->id}/forward", ['conversation_ids' => [$this->chat->id]])->assertForbidden();
        $this->putJson("/api/messages/{$message->id}/star")->assertForbidden();
        $this->putJson("/api/messages/{$message->id}/pin")->assertForbidden();
        $this->postJson("/api/messages/{$message->id}/hide")->assertForbidden();
        $this->patchJson("/api/conversations/{$this->chat->id}/settings", ['pinned' => true])->assertForbidden();
    }

    public function test_stars_are_private(): void
    {
        $message = $this->message($this->chat, $this->ann, 'Remember this');

        $this->actingAs($this->me)->putJson("/api/messages/{$message->id}/star")->assertOk()->assertJsonPath('message.is_starred', true);
        $this->putJson("/api/messages/{$message->id}/star")->assertOk();
        $this->getJson('/api/starred')->assertJsonCount(1, 'messages')->assertJsonPath('messages.0.body', 'Remember this');
        $this->actingAs($this->ann)->getJson('/api/starred')->assertJsonCount(0, 'messages');
        $this->getJson("/api/conversations/{$this->chat->id}/messages")->assertJsonPath('messages.0.is_starred', false);
        $this->actingAs($this->me)->deleteJson("/api/messages/{$message->id}/star")->assertJsonPath('message.is_starred', false);
        $this->actingAs($this->bob)->putJson("/api/messages/{$message->id}/star")->assertNotFound();
    }

    public function test_pins_show_for_everyone(): void
    {
        $first = $this->message($this->chat, $this->ann, 'One');
        $second = $this->message($this->chat, $this->me, 'Two');

        $this->actingAs($this->me)->putJson("/api/messages/{$first->id}/pin")->assertOk();
        $this->travel(1)->minutes();
        $this->putJson("/api/messages/{$second->id}/pin")->assertOk();
        $this->actingAs($this->ann)->getJson("/api/conversations/{$this->chat->id}/pins")->assertJsonPath('messages.*.body', ['Two', 'One']);
        $this->deleteJson("/api/messages/{$second->id}/pin")->assertJsonPath('message.pinned_at', null);

        for ($i = 0; $i < 9; $i++) {
            $this->putJson('/api/messages/'.$this->message($this->chat, $this->me)->id.'/pin')->assertOk();
        }
        $this->putJson('/api/messages/'.$this->message($this->chat, $this->me)->id.'/pin')->assertUnprocessable();
        $this->actingAs($this->bob)->getJson("/api/conversations/{$this->chat->id}/pins")->assertNotFound();
    }

    public function test_deleting_for_yourself_leaves_it_for_others(): void
    {
        $this->message($this->chat, $this->ann, 'Earlier');
        $message = $this->message($this->chat, $this->ann, 'Latest');

        $this->actingAs($this->me)->postJson("/api/messages/{$message->id}/hide")->assertOk();
        $this->postJson("/api/messages/{$message->id}/hide")->assertOk();
        $this->getJson("/api/conversations/{$this->chat->id}/messages")->assertJsonPath('messages.*.body', ['Earlier']);
        $this->getJson('/api/conversations')
            ->assertJsonPath('conversations.0.last_message.body', 'Earlier')
            ->assertJsonPath('conversations.0.unread_count', 1);
        $this->getJson('/api/search?q=latest')->assertJsonCount(0, 'messages');
        $this->actingAs($this->ann)->getJson("/api/conversations/{$this->chat->id}/messages")->assertJsonCount(2, 'messages');
    }

    public function test_pinning_muting_and_archiving_are_personal(): void
    {
        $url = "/api/conversations/{$this->chat->id}/settings";
        $until = now()->addHours(8)->startOfSecond();

        $this->actingAs($this->me)->patchJson($url, ['pinned' => true, 'muted_until' => $until->toISOString()])->assertOk()
            ->assertJsonPath('conversation.muted_until', $until->toISOString());
        $this->assertNotNull($this->getJson('/api/conversations')->json('conversations.0.pinned_at'));
        $this->patchJson($url, ['archived' => true])->assertJsonPath('conversation.pinned_at', null);
        $this->patchJson($url, ['muted_until' => null])->assertJsonPath('conversation.muted_until', null);
        $this->patchJson($url, ['muted_until' => now()->subDay()->toISOString()])->assertUnprocessable();
        $this->actingAs($this->ann)->getJson('/api/conversations')->assertJsonPath('conversations.0.archived_at', null);
        $this->actingAs($this->bob)->patchJson($url, ['pinned' => true])->assertNotFound();
    }

    public function test_a_deleted_chat_comes_back_with_the_next_message(): void
    {
        $this->message($this->chat, $this->ann, 'Old');
        $this->actingAs($this->me)->deleteJson("/api/conversations/{$this->chat->id}/history", ['hide' => true])->assertOk();
        $this->getJson('/api/conversations')->assertJsonCount(0, 'conversations');
        $this->actingAs($this->ann)->getJson("/api/conversations/{$this->chat->id}/messages")->assertJsonCount(1, 'messages');

        $this->postJson("/api/conversations/{$this->chat->id}/messages", ['body' => 'New'])->assertCreated();
        $this->actingAs($this->me)->getJson('/api/conversations')->assertJsonPath('conversations.0.last_message.body', 'New')->assertJsonPath('conversations.0.unread_count', 1);
        $this->getJson("/api/conversations/{$this->chat->id}/messages")->assertJsonPath('messages.*.body', ['New']);

        // Or when they start the chat again themselves.
        $this->deleteJson("/api/conversations/{$this->chat->id}/history", ['hide' => true]);
        $this->postJson('/api/conversations', ['user_id' => $this->ann->id])->assertOk()->assertJsonPath('conversation.last_message', null);
        $this->getJson('/api/conversations')->assertJsonCount(1, 'conversations');
    }

    public function test_message_info_shows_how_far_it_got(): void
    {
        $group = $this->groupConversation($this->me, $this->ann, $this->bob);
        $message = $this->message($group, $this->me);
        ConversationParticipant::where('conversation_id', $group->id)->where('user_id', $this->ann->id)->update(['last_read_message_id' => $message->id]);

        $people = $this->actingAs($this->me)->getJson("/api/messages/{$message->id}/info")->assertOk()->json('people');
        $this->assertSame(['seen', 'sent'], collect($people)->sortBy(fn ($p) => $p['user']['id'])->pluck('status')->all());

        // Turned off read receipts: no "seen", in either direction.
        $this->ann->update(['read_receipts' => false]);
        $this->assertSame('delivered', collect($this->getJson("/api/messages/{$message->id}/info")->json('people'))->firstWhere('user.id', $this->ann->id)['status']);
        $this->actingAs($this->ann)->getJson("/api/messages/{$message->id}/info")->assertForbidden();
    }
}
