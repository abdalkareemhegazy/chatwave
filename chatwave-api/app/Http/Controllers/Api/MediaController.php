<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\MessageResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\MessageMedia;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Hands out the files in messages. Only the conversation's participants get them
 * (MessageMediaPolicy), so the app fetches them with the viewer's token rather than linking
 * to them. Files never change, so the app may keep them.
 */
class MediaController extends Controller
{
    /** How long a link for playing or saving works. */
    private const LINK_HOURS = 6;

    /**
     * Most bytes in one answer while playing. Players ask for the next part themselves, and
     * a server that handles one request at a time isn't tied up by somebody's video.
     */
    private const PLAY_BYTES = 2 * 1024 * 1024;

    public function show(MessageMedia $media): StreamedResponse
    {
        return $this->file($media->file_path, $media->file_name, $media->mime_type);
    }

    /** The small picture of a photo or video. */
    public function thumbnail(MessageMedia $media): StreamedResponse
    {
        abort_unless($media->thumbnail_path !== null, 404);

        return $this->file($media->thumbnail_path, 'preview.jpg', 'image/jpeg');
    }

    /**
     * A temporary address for the viewer alone, for what a request with a token can't do:
     * playing a video while it loads, and saving a large file.
     */
    public function link(Request $request, MessageMedia $media): JsonResponse
    {
        $signed = fn (array $extra) => URL::temporarySignedRoute('media.open', now()->addHours(self::LINK_HOURS), [
            'media' => $media->id,
            'user' => $request->user()->id,
            ...$extra,
        ]);

        return response()->json([
            'url' => $signed([]),
            'download_url' => $signed(['download' => 1]),
        ]);
    }

    /**
     * Opens such an address. The signature says who it was made for; whether they may still
     * see the file is checked again every time.
     */
    public function open(Request $request, MessageMedia $media): Response
    {
        $viewer = User::find($request->integer('user'));
        abort_unless($viewer && ! $viewer->isSuspended() && Gate::forUser($viewer)->allows('view', $media), 404);

        $disk = Storage::disk(MessageMedia::DISK);
        abort_unless($disk->exists($media->file_path), 404);
        $path = $disk->path($media->file_path);

        // Only videos open in the browser; anything else is saved.
        if ($request->boolean('download') || $media->kind !== 'video') {
            return response()->download($path, $media->file_name, ['Content-Type' => 'application/octet-stream', ...$this->headers()]);
        }

        if (preg_match('/^bytes=(\d+)-(\d*)$/', (string) $request->header('Range'), $range)) {
            $last = $range[2] === '' ? PHP_INT_MAX : (int) $range[2];
            $request->headers->set('Range', 'bytes='.$range[1].'-'.min($last, (int) $range[1] + self::PLAY_BYTES - 1));
        }

        return new BinaryFileResponse($path, 200, ['Content-Type' => $media->mime_type, ...$this->headers()], false);
    }

    /**
     * Everything shared in a conversation, newest first: "media" (photos and videos),
     * "files" or "voice".
     */
    public function shared(Request $request, Conversation $conversation): JsonResponse
    {
        $kind = $request->validate(['kind' => ['required', Rule::in(['media', 'files', 'voice'])]])['kind'];
        $kinds = ['media' => ['image', 'video'], 'files' => ['file'], 'voice' => ['voice']][$kind];

        $messages = $conversation->messages()
            ->visibleTo($request->user())
            ->whereHas('media', fn ($media) => $media->whereIn('kind', $kinds))
            ->with(Message::RESOURCE_RELATIONS)
            ->orderByDesc('id')
            ->cursorPaginate(30);

        return response()->json([
            'messages' => MessageResource::collection($messages->items()),
            'next_cursor' => $messages->nextCursor()?->encode(),
        ]);
    }

    private function file(string $path, string $name, string $mimeType): StreamedResponse
    {
        $disk = Storage::disk(MessageMedia::DISK);
        abort_unless($disk->exists($path), 404);

        return $disk->response($path, $name, ['Content-Type' => $mimeType, ...$this->headers()]);
    }

    /**
     * @return array<string, string>
     */
    private function headers(): array
    {
        return [
            'Cache-Control' => 'private, max-age=31536000, immutable',
            // People can send anything: never let it run as a page of this site.
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; sandbox",
        ];
    }
}
