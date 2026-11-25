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
use App\Support\MessageReceipts;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Access is enforced by ConversationPolicy and MessagePolicy on the routes (see routes/api.php).
 */
class MessageController extends Controller
{
    public function __construct(protected ConversationService $conversationService) {}

    public function index(Request $request, Conversation $conversation): JsonResponse
    {
        // Fetching messages means the viewer's app has them.
        $this->conversationService->markDelivered($request->user(), $conversation);

        // Paginate on the unique, ever-increasing id. Paginating on created_at alone
        // skipped messages that shared a timestamp (common: second-level precision).
        $messages = $conversation->messages()
            ->with(Message::RESOURCE_RELATIONS)
            ->orderByDesc('id')
            ->cursorPaginate(30);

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

        $message->load(Message::RESOURCE_RELATIONS);
        $receipts = MessageReceipts::for($conversation->load('participants'), $request->user());

        return response()->json([
            'message' => (new MessageResource($message))->withReceipts($receipts),
        ], 201);
    }

    public function update(UpdateMessageRequest $request, Message $message): JsonResponse
    {
        $message->update([
            'body' => $request->validated('body'),
            'is_edited' => true,
            'edited_at' => now(),
        ]);

        $message->load(Message::RESOURCE_RELATIONS);

        return response()->json([
            'message' => new MessageResource($message),
        ]);
    }

    public function destroy(Message $message): JsonResponse
    {
        // "Removed for everyone" includes the recording itself, not just the message row.
        $media = $message->media()->get();

        DB::transaction(function () use ($message) {
            $message->media()->delete();
            $message->delete();
        });

        Storage::disk(MessageMedia::DISK)->delete($media->pluck('file_path')->all());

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
