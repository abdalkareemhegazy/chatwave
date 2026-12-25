<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\MessageMedia;
use App\Models\Role;
use App\Models\User;
use App\Services\ExpiredMessages;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DisappearingMessagesTest extends TestCase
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

    private function send(string $body, ?int $replyTo = null): int
    {
        return $this->postJson("/api/conversations/{$this->chat->id}/messages", ['body' => $body, 'reply_to_id' => $replyTo])->assertCreated()->json('message.id');
    }

    public function test_new_messages_disappear_and_old_ones_stay(): void
    {
        $this->actingAs($this->me);
        $this->send('Stays');
        $this->putJson("/api/conversations/{$this->chat->id}/disappearing", ['seconds' => 86400])->assertOk()->assertJsonPath('conversation.disappear_after', 86400);
        $gone = $this->send('Secret plan');
        $this->putJson("/api/messages/{$gone}/star");
        $this->putJson("/api/messages/{$gone}/pin");
        $this->putJson("/api/conversations/{$this->chat->id}/disappearing", ['seconds' => null]);
        $reply = $this->send('Answer', $gone);
        $this->getJson("/api/messages/{$reply}")->assertJsonPath('message.reply_to.body', 'Secret plan')->assertJsonPath('message.expires_at', null);

        $this->travel(25)->hours();
        $this->actingAs($this->ann);
        $bodies = $this->getJson("/api/conversations/{$this->chat->id}/messages")->json('messages.*.body');
        $this->assertSame(['Answer', null, null, 'Stays'], $bodies);
        $this->getJson("/api/messages/{$gone}")->assertNotFound();
        $this->getJson("/api/conversations/{$this->chat->id}/pins")->assertJsonMissing(['body' => 'Secret plan']);
        $this->getJson('/api/search?q=secret')->assertJsonMissing(['body' => 'Secret plan']);
        $this->assertStringNotContainsString('Secret plan', $this->getJson("/api/messages/{$reply}")->assertOk()->getContent());
        $this->actingAs($this->me);
        $this->assertStringNotContainsString('Secret plan', $this->getJson('/api/starred')->getContent());
    }

    public function test_they_are_removed_for_good_with_their_files(): void
    {
        Storage::fake(MessageMedia::DISK);
        $this->chat->update(['disappear_after' => 86400]);
        $message = $this->chat->messages()->create(['sender_id' => $this->me->id, 'type' => 'file']);
        $media = $message->media()->create(['kind' => 'file', 'file_path' => 'files/a.txt', 'file_name' => 'a.txt', 'file_size' => 1, 'mime_type' => 'text/plain']);
        Storage::disk(MessageMedia::DISK)->put('files/a.txt', 'x');

        app(ExpiredMessages::class)->purge();
        $this->assertDatabaseCount('messages', 1);

        $this->travel(25)->hours();
        $this->actingAs($this->ann)->getJson("/api/media/{$media->id}")->assertNotFound();
        $this->getJson('/api/conversations')->assertJsonPath('conversations.0.last_message', null)->assertJsonPath('conversations.0.unread_count', 0);
        $this->assertDatabaseCount('messages', 0);
        $this->assertDatabaseCount('message_media', 0);
        Storage::disk(MessageMedia::DISK)->assertMissing('files/a.txt');
    }

    public function test_who_may_set_it(): void
    {
        $group = $this->groupConversation($this->me, $this->ann);
        $group->group()->updateOrCreate([], ['name' => 'Team', 'only_admins_edit' => true]);
        $url = "/api/conversations/{$group->id}/disappearing";
        $this->actingAs($this->ann)->putJson($url, ['seconds' => 86400])->assertForbidden();
        $this->actingAs(User::factory()->create())->putJson($url, ['seconds' => 86400])->assertNotFound();
        $this->actingAs($this->me)->putJson("/api/conversations/{$this->chat->id}/disappearing", ['seconds' => 5])->assertUnprocessable();

        Role::member()->update(['permissions' => []]);
        Role::forgetCache();
        $this->actingAs($this->me->fresh())->putJson("/api/conversations/{$this->chat->id}/disappearing", ['seconds' => 86400])->assertForbidden();
    }
}
