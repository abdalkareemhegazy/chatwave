<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use App\Models\VoiceTranscript;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class SearchTest extends TestCase
{
    use RefreshDatabase;

    private function search(User $user, string $term): array
    {
        return collect($this->actingAs($user)->getJson('/api/search?'.http_build_query(['q' => $term]))->assertOk()->json('messages'))
            ->pluck('id')->all();
    }

    public function test_finds_only_messages_in_your_own_conversations(): void
    {
        [$me, $ann, $mallory] = User::factory()->count(3)->create();
        $mine = $this->message($this->privateConversation($me, $ann), $ann, 'The Budget is ready');
        $this->message($this->privateConversation($ann, $mallory), $ann, 'secret budget');

        $this->assertSame([$mine->id], $this->search($me, 'budget'));

        // Deleted messages and wildcards find nothing.
        $this->assertSame([], $this->search($me, '%%'));
        $mine->delete();
        $this->assertSame([], $this->search($me, 'budget'));
    }

    public function test_arabic_spelling_differences_dont_matter(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $message = $this->message($this->privateConversation($me, $ann), $ann, 'وصلت أَحْمَدُ إلى المدرسة');

        foreach (['احمد', 'أحمد', 'المدرسه', 'الي المدرسة'] as $term) {
            $this->assertSame([$message->id], $this->search($me, $term), $term);
        }

        // Editing keeps the search text current.
        $this->actingAs($ann)->putJson("/api/messages/{$message->id}", ['body' => 'تم الإلغاء'])->assertOk();
        $this->assertSame([], $this->search($me, 'احمد'));
        $this->assertSame([$message->id], $this->search($me, 'الالغاء'));
    }

    public function test_finds_what_was_said_in_voice_messages(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $message = $this->privateConversation($me, $ann)->messages()->create(['sender_id' => $ann->id, 'type' => 'audio']);
        $media = $message->media()->create(['file_path' => 'voice/x.webm', 'file_name' => 'v.webm', 'file_size' => 1, 'mime_type' => 'audio/webm']);

        VoiceTranscript::create(['message_media_id' => $media->id, 'user_id' => $ann->id, 'language' => 'en', 'text' => 'Meet at the airport']);
        $this->assertSame([$message->id], $this->search($me, 'AIRPORT'));

        // Someone with their own text searches that, not the sender's.
        VoiceTranscript::create(['message_media_id' => $media->id, 'user_id' => $me->id, 'language' => 'en', 'text' => 'Meet at the harbour']);
        $this->assertSame([], $this->search($me, 'airport'));
        $this->assertSame([$message->id], $this->search($me, 'harbour'));
        $this->assertSame([], $this->search($ann, 'harbour'));
    }

    public function test_searching_and_voice_messages_need_a_role_that_allows_them(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $conversation = $this->privateConversation($me, $ann);
        Role::member()->update(['permissions' => []]);
        Role::forgetCache();

        $this->actingAs($me)->getJson('/api/search?q=hello')->assertForbidden();
        $this->actingAs($me)->post("/api/conversations/{$conversation->id}/messages", [
            'audio' => UploadedFile::fake()->create('voice.webm', 10, 'video/webm'), 'duration_ms' => 1000,
        ], ['Accept' => 'application/json'])->assertForbidden()->assertJsonPath('message', "Your role doesn't allow sending voice messages.");
        $this->actingAs($me)->postJson("/api/conversations/{$conversation->id}/messages", ['body' => 'text is fine'])->assertCreated();
    }

    public function test_history_can_reach_back_to_a_message(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $conversation = $this->privateConversation($me, $ann);
        $ids = collect(range(1, 100))->map(fn ($i) => $this->message($conversation, $ann, "m{$i}")->id);

        $first = $this->actingAs($me)->getJson("/api/conversations/{$conversation->id}/messages")->assertJsonCount(30, 'messages');
        $next = $this->getJson("/api/conversations/{$conversation->id}/messages?".http_build_query(['cursor' => $first->json('next_cursor'), 'until' => $ids[14]]))
            ->assertJsonCount(66, 'messages');
        $this->assertSame($ids[69], $next->json('messages.0.id'));
        $this->assertSame($ids[4], $next->json('messages.65.id'));

        // Made-up cursors don't crash.
        $this->getJson("/api/conversations/{$conversation->id}/messages?cursor=abc&until={$ids[50]}")->assertOk();
    }
}
