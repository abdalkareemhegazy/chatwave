<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\MessageMedia;
use App\Models\Role;
use App\Models\User;
use App\Models\VoiceTranscript;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TranscriptTest extends TestCase
{
    use RefreshDatabase;

    private function voice(Conversation $conversation, User $sender): MessageMedia
    {
        $message = $conversation->messages()->create(['sender_id' => $sender->id, 'type' => 'audio']);

        return $message->media()->create([
            'kind' => 'voice',
            'file_path' => 'voice/x.webm', 'file_name' => 'voice-message.webm', 'file_size' => 10,
            'mime_type' => 'audio/webm', 'duration_ms' => 3000, 'waveform' => [1, 2],
        ]);
    }

    public function test_the_senders_text_is_shared_and_your_own_replaces_it_only_for_you(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $conversation = $this->privateConversation($me, $ann);
        $media = $this->voice($conversation, $me);
        $url = "/api/conversations/{$conversation->id}/messages";

        // Ann converts it first: only she sees that text.
        $this->actingAs($ann)->putJson("/api/media/{$media->id}/transcript", ['text' => 'made up', 'language' => 'en'])
            ->assertOk()->assertJsonPath('transcript.text', 'made up');
        $this->actingAs($me)->getJson($url)->assertJsonPath('messages.0.media.0.transcript', null);
        $this->actingAs($ann)->getJson($url)->assertJsonPath('messages.0.media.0.transcript.text', 'made up');

        // The sender's text reaches people who don't have their own.
        $words = [['Hello', 0, 400], ['there', 450, 900]];
        $this->actingAs($me)->putJson("/api/media/{$media->id}/transcript", ['text' => 'Hello there', 'language' => 'en', 'words' => $words])->assertOk();
        $this->actingAs($me)->getJson($url)
            ->assertJsonPath('messages.0.media.0.transcript.text', 'Hello there')
            ->assertJsonPath('messages.0.media.0.transcript.words', $words);
        $this->actingAs($ann)->getJson($url)->assertJsonPath('messages.0.media.0.transcript.text', 'made up');

        $ann->hasMany(VoiceTranscript::class)->delete();
        $this->actingAs($ann)->getJson($url)->assertJsonPath('messages.0.media.0.transcript.text', 'Hello there');
    }

    public function test_saving_text_needs_to_be_in_the_conversation_and_a_role_that_allows_it(): void
    {
        [$me, $ann, $mallory] = User::factory()->count(3)->create();
        $media = $this->voice($this->privateConversation($me, $ann), $me);
        $body = ['text' => 'hi', 'language' => 'en'];

        $this->actingAs($mallory)->putJson("/api/media/{$media->id}/transcript", $body)->assertNotFound();
        $this->actingAs($me)->putJson("/api/media/{$media->id}/transcript", ['text' => 'hi', 'language' => '<b>', 'words' => [['a', 1]]])
            ->assertJsonValidationErrors(['language', 'words.0']);

        Role::member()->update(['permissions' => ['voice.send']]);
        Role::forgetCache();
        $this->actingAs($me)->putJson("/api/media/{$media->id}/transcript", $body)->assertForbidden();
    }
}
