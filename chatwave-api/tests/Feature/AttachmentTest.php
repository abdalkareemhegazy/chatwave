<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\UploadController;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\MessageMedia;
use App\Models\Role;
use App\Models\Upload;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class AttachmentTest extends TestCase
{
    use RefreshDatabase;

    /** A 1×1 PNG and a 1×1 JPEG. */
    private const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    private const JPEG = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

    private User $me;

    private User $ann;

    private Conversation $conversation;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake(MessageMedia::DISK);
        [$this->me, $this->ann] = User::factory()->count(2)->create()->all();
        $this->conversation = $this->privateConversation($this->me, $this->ann);
    }

    /** Uploads bytes the way the app does, and returns the upload's id. */
    private function upload(string $bytes, string $name = 'file.bin', ?User $as = null, int $pieceSize = 1_000_000): string
    {
        $this->actingAs($as ?? $this->me);
        $id = $this->postJson('/api/uploads', ['name' => $name, 'size' => strlen($bytes)])->assertCreated()->json('upload.id');
        foreach (str_split($bytes, $pieceSize) as $index => $piece) {
            $this->piece($id, $index * $pieceSize, $piece)->assertOk();
        }

        return $id;
    }

    private function piece(string $id, int $offset, string $bytes): TestResponse
    {
        return $this->call('PUT', "/api/uploads/{$id}?offset={$offset}", server: [
            'CONTENT_TYPE' => 'application/octet-stream',
            'CONTENT_LENGTH' => strlen($bytes),
            'HTTP_ACCEPT' => 'application/json',
        ], content: $bytes);
    }

    /** Enough of an MP4 to be recognized as one. */
    private function mp4(int $size = 5_000_000): string
    {
        return str_pad("\0\0\0\x18ftypmp42\0\0\0\0mp42isom", $size, "\0");
    }

    private function send(array $data): TestResponse
    {
        return $this->actingAs($this->me)->postJson("/api/conversations/{$this->conversation->id}/messages", $data);
    }

    public function test_a_photo_with_a_caption_arrives_with_its_size_and_small_picture(): void
    {
        $id = $this->upload(base64_decode(self::PNG), 'beach.png');

        $response = $this->send([
            'body' => 'The beach',
            'attachments' => [['upload_id' => $id, 'width' => 999, 'height' => 999, 'thumbnail' => self::JPEG]],
        ]);

        $response->assertCreated()
            ->assertJsonPath('message.type', 'image')
            ->assertJsonPath('message.body', 'The beach')
            ->assertJsonPath('message.media.0.kind', 'image')
            ->assertJsonPath('message.media.0.file_name', 'beach.png')
            // Measured here, not taken from the app.
            ->assertJsonPath('message.media.0.width', 1);

        $media = MessageMedia::sole();
        Storage::disk(MessageMedia::DISK)->assertExists($media->file_path);
        $this->assertSame(0, Upload::count());
        $this->assertSame([], Storage::disk(MessageMedia::DISK)->allFiles('uploads'));

        $this->actingAs($this->ann)->get("/api/media/{$media->id}")->assertOk()->assertHeader('Content-Type', 'image/png')->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->actingAs($this->ann)->getJson('/api/conversations')
            ->assertJsonPath('conversations.0.last_message.media.0.kind', 'image');
    }

    public function test_files_arrive_in_pieces_and_pick_up_where_they_stopped(): void
    {
        $bytes = random_bytes(2500);
        $this->actingAs($this->me);
        $id = $this->postJson('/api/uploads', ['name' => 'report.dat', 'size' => 2500])->json('upload.id');

        $this->piece($id, 0, substr($bytes, 0, 1000))->assertJsonPath('upload.received', 1000);
        // Sent twice, or out of order: ignored, and the answer says where to go on.
        $this->piece($id, 0, substr($bytes, 0, 1000))->assertOk()->assertJsonPath('upload.received', 1000);
        $this->piece($id, 2000, substr($bytes, 2000))->assertOk()->assertJsonPath('upload.received', 1000);

        // Not finished yet.
        $this->send(['attachments' => [['upload_id' => $id]]])->assertUnprocessable();

        $this->piece($id, 1000, substr($bytes, 1000))->assertJsonPath('upload.received', 2500);
        $this->piece($id, 2500, 'more')->assertUnprocessable();

        $this->send(['attachments' => [['upload_id' => $id]]])->assertCreated()
            ->assertJsonPath('message.type', 'file')
            ->assertJsonPath('message.body', null);
        $this->assertSame($bytes, Storage::disk(MessageMedia::DISK)->get(MessageMedia::sole()->file_path));
    }

    public function test_limits_on_files(): void
    {
        $this->actingAs($this->me);
        $this->postJson('/api/uploads', ['name' => 'big.zip', 'size' => UploadController::MAX_BYTES + 1])->assertUnprocessable();
        $this->postJson('/api/uploads', ['name' => 'empty.txt', 'size' => 0])->assertUnprocessable();
        $this->send(['attachments' => array_map(fn ($i) => ['upload_id' => "x{$i}"], range(1, 11))])->assertJsonValidationErrors('attachments');
        $this->send(['attachments' => []])->assertUnprocessable();
    }

    public function test_nobody_can_use_someone_elses_upload(): void
    {
        $id = $this->upload('secret', 'secret.txt', $this->ann);

        $this->actingAs($this->me);
        $this->piece($id, 0, 'x')->assertNotFound();
        $this->deleteJson("/api/uploads/{$id}")->assertNoContent();
        $this->assertSame(1, Upload::count());
        $this->send(['attachments' => [['upload_id' => $id]]])->assertJsonValidationErrors('attachments.0.upload_id');
    }

    public function test_a_file_is_what_it_contains_not_what_it_is_called(): void
    {
        $id = $this->upload('<html><script>alert(1)</script></html>', 'photo.jpg');

        $this->send(['attachments' => [['upload_id' => $id, 'thumbnail' => self::JPEG]]])->assertCreated()
            ->assertJsonPath('message.type', 'file')
            ->assertJsonPath('message.media.0.kind', 'file')
            ->assertJsonPath('message.media.0.has_thumbnail', false);

        $link = $this->getJson('/api/media/'.MessageMedia::sole()->id.'/link')->json('url');
        $this->assertStringContainsString('attachment', (string) $this->get($link)->assertOk()->headers->get('Content-Disposition'));
    }

    public function test_photos_and_videos_travel_together_and_can_be_sent_as_files(): void
    {
        $photo = $this->upload(base64_decode(self::PNG), 'a.png');
        $video = $this->upload($this->mp4(), 'b.mp4');

        $this->send(['attachments' => [
            ['upload_id' => $photo],
            ['upload_id' => $video, 'width' => 1280, 'height' => 720, 'duration_ms' => 4200],
        ]])->assertCreated()
            ->assertJsonPath('message.type', 'image')
            ->assertJsonPath('message.media.1.kind', 'video')
            ->assertJsonPath('message.media.1.width', 1280)
            ->assertJsonPath('message.media.1.duration_ms', 4200);

        $original = $this->upload(base64_decode(self::PNG), 'a.png');
        $this->send(['attachments' => [['upload_id' => $original, 'as_file' => true]]])->assertCreated()
            ->assertJsonPath('message.type', 'file');
    }

    public function test_videos_play_from_a_link_made_for_one_person(): void
    {
        $id = $this->upload($this->mp4(), 'clip.mp4');
        $this->send(['attachments' => [['upload_id' => $id]]])->assertCreated()->assertJsonPath('message.type', 'video');
        $media = MessageMedia::sole();

        $mallory = User::factory()->create();
        $this->actingAs($mallory)->getJson("/api/media/{$media->id}/link")->assertNotFound();
        $link = $this->actingAs($this->ann)->getJson("/api/media/{$media->id}/link")->assertOk()->json('url');

        $this->forgetAuthentication();
        // A part at a time, so one video doesn't keep a small server busy.
        $response = $this->get($link, ['Range' => 'bytes=0-']);
        $response->assertStatus(206)->assertHeader('Content-Type', 'video/mp4');
        $this->assertSame('bytes 0-2097151/5000000', $response->headers->get('Content-Range'));
        $this->assertSame('bytes 4999000-4999999/5000000', $this->get($link, ['Range' => 'bytes=4999000-'])->headers->get('Content-Range'));

        $this->get(str_replace("user={$this->ann->id}", "user={$mallory->id}", $link))->assertForbidden();
        $this->ann->forceFill(['suspended_at' => now()])->save();
        $this->get($link)->assertNotFound();
        $this->travel(7)->hours();
        $this->get($link)->assertForbidden();
    }

    public function test_roles_decide_who_sends_photos_and_files(): void
    {
        $id = $this->upload(base64_decode(self::PNG), 'a.png');
        $file = $this->upload('text', 'a.txt');

        Role::member()->update(['permissions' => ['files.send']]);
        $this->me->refresh();
        $this->send(['attachments' => [['upload_id' => $id]]])->assertForbidden();
        $this->send(['attachments' => [['upload_id' => $file]]])->assertCreated();

        Role::member()->update(['permissions' => []]);
        $this->actingAs($this->me->refresh())->postJson('/api/uploads', ['name' => 'a.png', 'size' => 5])->assertForbidden();
    }

    public function test_deleting_the_message_deletes_its_files(): void
    {
        $id = $this->upload(base64_decode(self::PNG), 'a.png');
        $message = $this->send(['attachments' => [['upload_id' => $id, 'thumbnail' => self::JPEG]]])->json('message.id');

        $this->deleteJson("/api/messages/{$message}")->assertOk();
        $this->assertSame([], Storage::disk(MessageMedia::DISK)->allFiles());
    }

    public function test_shared_media_and_files_are_listed_for_participants(): void
    {
        $photo = $this->upload(base64_decode(self::PNG), 'a.png');
        $file = $this->upload('text', 'التقرير النهائي.txt');
        $this->send(['attachments' => [['upload_id' => $photo]]]);
        $this->send(['attachments' => [['upload_id' => $file]]]);

        $url = "/api/conversations/{$this->conversation->id}/media";
        $this->actingAs($this->ann)->getJson("{$url}?kind=media")->assertJsonCount(1, 'messages')->assertJsonPath('messages.0.media.0.file_name', 'a.png');
        $this->getJson("{$url}?kind=files")->assertJsonCount(1, 'messages');
        $this->getJson("{$url}?kind=voice")->assertJsonCount(0, 'messages');
        $this->getJson("{$url}?kind=other")->assertUnprocessable();
        $this->actingAs(User::factory()->create())->getJson("{$url}?kind=media")->assertNotFound();

        // Files are found by name.
        $this->actingAs($this->ann)->getJson('/api/search?q='.urlencode('النهائى'))->assertJsonCount(1, 'messages');
    }

    public function test_captions_can_be_edited(): void
    {
        $id = $this->upload('text', 'plan.txt');
        $message = $this->send(['body' => 'Old', 'attachments' => [['upload_id' => $id]]])->json('message.id');

        $this->putJson("/api/messages/{$message}", ['body' => 'New'])->assertOk()->assertJsonPath('message.body', 'New');
        $this->getJson('/api/search?q=plan')->assertJsonCount(1, 'messages');
        $this->assertSame('new plan.txt', Message::find($message)->search_text);
    }

    public function test_unsent_uploads_are_removed_after_a_day(): void
    {
        $this->upload('left behind');
        $this->travel(25)->hours();
        $this->artisan('model:prune')->assertSuccessful();

        $this->assertSame(0, Upload::count());
        $this->assertSame([], Storage::disk(MessageMedia::DISK)->allFiles());
    }
}
