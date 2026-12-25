<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Messages\StoreMessageRequest;
use App\Http\Requests\Messages\UpdateMessageRequest;
use App\Http\Resources\MessageResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\MessageMedia;
use App\Services\ConversationService;
use App\Services\Realtime;
use App\Support\MessageReceipts;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\Cursor;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Access is enforced by ConversationPolicy and MessagePolicy on the routes (see routes/api.php).
 */
class MessageController extends Controller
{
    private const PAGE = 30;

    private const MAX_PAGE = 300;

    public function __construct(protected ConversationService $conversationService, protected Realtime $realtime) {}

    public function index(Request $request, Conversation $conversation): JsonResponse
    {
        // Fetching messages means the viewer's app has them.
        $this->conversationService->markDelivered($request->user(), $conversation);

        $page = $request->validate([
            // Load at least back to this message (jumping to a quote or a search result).
            'until' => ['sometimes', 'integer', 'min:1'],
        ]);

        // Paginate on the unique, ever-increasing id. Paginating on created_at alone
        // skipped messages that shared a timestamp (common: second-level precision).
        $messages = $conversation->messages()
            ->with(Message::RESOURCE_RELATIONS)
            ->orderByDesc('id')
            ->cursorPaginate($this->pageSize($conversation, $page['until'] ?? null, Cursor::fromEncoded($request->query('cursor'))));

        $receipts = MessageReceipts::for($conversation->load('participants'), $request->user());

        return response()->json([
            'messages' => collect($messages->items())->map(fn (Message $message) => (new MessageResource($message))->withReceipts($receipts)),
            'next_cursor' => $messages->nextCursor()?->encode(),
            // Lets the app update the status of older messages it already has.
            'receipts' => $receipts?->toArray(),
        ]);
    }

    public function store(StoreMessageRequest $request, Conversation $conversation): JsonResponse
    {
        /** @var UploadedFile|null $audio */
        $audio = $request->file('audio');
        // Recordings go on the private disk: only participants may download them.
        $path = $audio?->store('voice', MessageMedia::DISK);

        abort_if($audio && ! $path, 500, __('The voice message could not be saved.'));

        try {
            $message = DB::transaction(function () use ($request, $conversation, $audio, $path) {
                $message = $conversation->messages()->create([
                    'sender_id' => $request->user()->id,
                    'type' => $audio ? 'audio' : 'text',
                    'body' => $audio ? null : $request->validated('body'),
                    'reply_to_id' => $request->validated('reply_to_id'),
                ]);

                if ($audio) {
                    $message->media()->create([
                        'file_path' => $path,
                        'file_name' => 'voice-message.'.pathinfo($path, PATHINFO_EXTENSION),
                        'file_size' => $audio->getSize(),
                        'mime_type' => self::audioMimeType((string) $audio->getMimeType()),
                        'duration_ms' => (int) $request->validated('duration_ms'),
                        'waveform' => array_map('intval', $request->validated('waveform') ?? []),
                    ]);
                }

                // Keeps the conversation list sorted by latest activity.
                $conversation->touch();

                return $message;
            });
        } catch (Throwable $e) {
            if ($path) {
                Storage::disk(MessageMedia::DISK)->delete($path);
            }

            throw $e;
        }

        $this->realtime->messageChanged($message, $request->user(), 'created');

        return $this->respond($request, $message, 201);
    }

    /**
     * One message, for apps that heard it changed.
     */
    public function show(Request $request, Message $message): JsonResponse
    {
        return $this->respond($request, $message);
    }

    public function update(UpdateMessageRequest $request, Message $message): JsonResponse
    {
        $message->update([
            'body' => $request->validated('body'),
            'is_edited' => true,
            'edited_at' => now(),
        ]);

        $this->realtime->messageChanged($message, $request->user(), 'edited');

        return $this->respond($request, $message);
    }

    private function respond(Request $request, Message $message, int $status = 200): JsonResponse
    {
        $message->load(Message::RESOURCE_RELATIONS);
        $receipts = MessageReceipts::for($message->conversation->load('participants'), $request->user());

        return response()->json([
            'message' => (new MessageResource($message))->withReceipts($receipts),
        ], $status);
    }

    public function destroy(Request $request, Message $message): JsonResponse
    {
        // "Removed for everyone" includes the recording itself, not just the message row.
        $media = $message->media()->get();

        DB::transaction(function () use ($message) {
            $message->media()->delete();
            $message->delete();
        });

        Storage::disk(MessageMedia::DISK)->delete($media->pluck('file_path')->all());

        $this->realtime->messageChanged($message, $request->user(), 'deleted');

        return response()->json([
            'message' => __('Message deleted successfully.'),
        ]);
    }

    public function markAsRead(Request $request, Conversation $conversation): JsonResponse
    {
        $upTo = $request->validate([
            'message_id' => ['sometimes', 'nullable', 'integer', 'min:1'],
        ])['message_id'] ?? null;

        $this->conversationService->markAsRead($conversation, $request->user(), $upTo);

        return response()->json([
            'message' => __('Messages marked as read.'),
        ]);
    }

    /**
     * Usually 30. When jumping back to a message: enough to reach it with a few before it
     * for context, but never more than MAX_PAGE at once (the app then asks again).
     */
    private function pageSize(Conversation $conversation, ?int $until, ?Cursor $cursor): int
    {
        if ($until === null) {
            return self::PAGE;
        }

        $before = $cursor?->toArray()['id'] ?? null;
        $needed = $conversation->messages()
            ->where('id', '>=', $until)
            ->when($before, fn ($query) => $query->where('id', '<', $before))
            ->count();

        return max(self::PAGE, min(self::MAX_PAGE, $needed + 10));
    }

    /**
     * Audio-only WebM, Ogg and MP4 files are detected as their container's generic type;
     * record them as the audio they are.
     */
    private static function audioMimeType(string $detected): string
    {
        return match ($detected) {
            'video/webm' => 'audio/webm',
            'application/ogg' => 'audio/ogg',
            'video/mp4', 'audio/x-m4a' => 'audio/mp4',
            'audio/x-wav' => 'audio/wav',
            default => $detected,
        };
    }
}
