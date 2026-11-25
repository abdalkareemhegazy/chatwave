<?php

namespace Tests\Feature;

use App\Models\Message;
use App\Models\MessageMedia;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class VoiceMessageTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake(MessageMedia::DISK);
    }

    private function recording(string $name = 'voice.webm', string $mimeType = 'video/webm', int $kilobytes = 40): UploadedFile
    {
        return UploadedFile::fake()->create($name, $kilobytes, $mimeType);
    }

    public function test_a_voice_message_is_stored_privately_with_its_length_and_waveform(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $conversation = $this->privateConversation($me, $ann);

        $response = $this->actingAs($me)->post("/api/conversations/{$conversation->id}/messages", [
            // Browsers record audio-only WebM, which is detected as "video/webm".
            'audio' => $this->recording(),
            'duration_ms' => 12_400,
            'waveform' => [0, 12, 80, 100, 45],
        ], ['Accept' => 'application/json']);

        $response->assertCreated()
            ->assertJsonPath('message.type', 'audio')
            ->assertJsonPath('message.body', null)
            ->assertJsonPath('message.media.0.mime_type', 'audio/webm')
            ->assertJsonPath('message.media.0.duration_ms', 12_400)
            ->assertJsonPath('message.media.0.waveform', [0, 12, 80, 100, 45])
            ->assertJsonPath('message.media.0.file_name', 'voice-message.webm');

        $media = MessageMedia::sole();
        $this->assertStringStartsWith('voice/', $media->file_path);
        Storage::disk(MessageMedia::DISK)->assertExists($media->file_path);
        // Not on the public disk, and the link is the authenticated download route.
        Storage::disk('public')->assertMissing($media->file_path);
        $this->assertSame(url("/api/media/{$media->id}"), $response->json('message.media.0.url'));

        // It's the conversation's latest message, and shows up in history for both people.
        $this->actingAs($ann)->getJson("/api/conversations/{$conversation->id}/messages")
            ->assertJsonPath('messages.0.type', 'audio')
            ->assertJsonPath('messages.0.media.0.duration_ms', 12_400);
        $this->actingAs($ann)->getJson('/api/conversations')
            ->assertJsonPath('conversations.0.last_message.type', 'audio');
    }

    public function test_only_participants_can_download_a_recording(): void
    {
        [$me, $ann, $mallory] = User::factory()->count(3)->create();
        $conversation = $this->privateConversation($me, $ann);

        $this->actingAs($me)->post("/api/conversations/{$conversation->id}/messages", [
            'audio' => $this->recording(),
            'duration_ms' => 2000,
        ], ['Accept' => 'application/json'])->assertCreated();

        $media = MessageMedia::sole();

        $this->actingAs($ann)->get("/api/media/{$media->id}")
            ->assertOk()
            ->assertHeader('Content-Type', 'audio/webm');

        $this->actingAs($mallory)->getJson("/api/media/{$media->id}")->assertNotFound();

        $this->forgetAuthentication();
        $this->getJson("/api/media/{$media->id}")->assertUnauthorized();
    }

    public function test_deleting_a_voice_message_deletes_the_recording(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $conversation = $this->privateConversation($me, $ann);

        $this->actingAs($me)->post("/api/conversations/{$conversation->id}/messages", [
            'audio' => $this->recording(),
            'duration_ms' => 2000,
        ], ['Accept' => 'application/json'])->assertCreated();

        $media = MessageMedia::sole();
        $message = Message::sole();

        // Only the sender can delete it.
        $this->actingAs($ann)->deleteJson("/api/messages/{$message->id}")->assertForbidden();
        Storage::disk(MessageMedia::DISK)->assertExists($media->file_path);

        $this->actingAs($me)->deleteJson("/api/messages/{$message->id}")->assertOk();

        Storage::disk(MessageMedia::DISK)->assertMissing($media->file_path);
        $this->assertSame(0, MessageMedia::count());
        $this->actingAs($ann)->getJson("/api/media/{$media->id}")->assertNotFound();
    }

    public function test_recordings_are_checked(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $url = "/api/conversations/{$this->privateConversation($me, $ann)->id}/messages";
        $json = ['Accept' => 'application/json'];

        // Not audio.
        $this->actingAs($me)->post($url, ['audio' => UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf'), 'duration_ms' => 1000], $json)
            ->assertJsonValidationErrors(['audio' => "That recording's format isn't supported."]);

        // Too large, too long, or no length at all.
        $this->actingAs($me)->post($url, ['audio' => $this->recording(kilobytes: 7000), 'duration_ms' => 1000], $json)
            ->assertJsonValidationErrors(['audio' => 'That recording is too large.']);
        $this->actingAs($me)->post($url, ['audio' => $this->recording(), 'duration_ms' => 300_001], $json)
            ->assertJsonValidationErrors(['duration_ms' => 'Voice messages can be up to 5 minutes long.']);
        $this->actingAs($me)->post($url, ['audio' => $this->recording()], $json)
            ->assertJsonValidationErrors(['duration_ms']);

        // A waveform is a short list of small numbers.
        $this->actingAs($me)->post($url, ['audio' => $this->recording(), 'duration_ms' => 1000, 'waveform' => [50, 101]], $json)
            ->assertJsonValidationErrors(['waveform.1']);
        $this->actingAs($me)->post($url, ['audio' => $this->recording(), 'duration_ms' => 1000, 'waveform' => range(0, 64)], $json)
            ->assertJsonValidationErrors(['waveform']);

        // Text or voice, not both.
        $this->actingAs($me)->post($url, ['audio' => $this->recording(), 'duration_ms' => 1000, 'body' => 'and a caption'], $json)
            ->assertJsonValidationErrors(['body' => 'Send text or a voice message, not both.']);

        $this->assertSame(0, Message::count());
        $this->assertSame([], Storage::disk(MessageMedia::DISK)->allFiles());
    }

    public function test_other_recording_formats_are_accepted(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $url = "/api/conversations/{$this->privateConversation($me, $ann)->id}/messages";

        // Firefox records Ogg; Safari records MP4 (detected as video).
        foreach ([['voice.ogg', 'audio/ogg', 'audio/ogg'], ['voice.m4a', 'video/mp4', 'audio/mp4']] as [$name, $detected, $stored]) {
            $this->actingAs($me)->post($url, ['audio' => $this->recording($name, $detected), 'duration_ms' => 1500], ['Accept' => 'application/json'])
                ->assertCreated()
                ->assertJsonPath('message.media.0.mime_type', $stored);
        }
    }

    public function test_voice_messages_can_quote_and_be_quoted_but_not_edited(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $conversation = $this->privateConversation($me, $ann);
        $question = $this->message($conversation, $ann, 'How did it go?');

        $voice = $this->actingAs($me)->post("/api/conversations/{$conversation->id}/messages", [
            'audio' => $this->recording(),
            'duration_ms' => 4000,
            'reply_to_id' => $question->id,
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('message.reply_to.body', 'How did it go?')
            ->assertJsonPath('message.reply_to.type', 'text')
            ->json('message.id');

        // Replying to the voice message: the quote says it's audio (there is no text to show).
        $this->actingAs($ann)->postJson("/api/conversations/{$conversation->id}/messages", ['body' => 'Great!', 'reply_to_id' => $voice])
            ->assertCreated()
            ->assertJsonPath('message.reply_to.type', 'audio')
            ->assertJsonPath('message.reply_to.body', null);

        $this->actingAs($me)->putJson("/api/messages/{$voice}", ['body' => 'now it is text'])->assertForbidden();
    }

    public function test_blocked_people_cannot_send_voice_messages(): void
    {
        [$me, $ann] = User::factory()->count(2)->create();
        $conversation = $this->privateConversation($me, $ann);
        $this->actingAs($ann)->postJson("/api/users/{$me->id}/block")->assertOk();

        $this->actingAs($me)->post("/api/conversations/{$conversation->id}/messages", [
            'audio' => $this->recording(),
            'duration_ms' => 2000,
        ], ['Accept' => 'application/json'])->assertForbidden();

        $this->assertSame([], Storage::disk(MessageMedia::DISK)->allFiles());
    }
}
