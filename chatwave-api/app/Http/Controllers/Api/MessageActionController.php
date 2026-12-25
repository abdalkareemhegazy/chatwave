<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Http\Resources\MessageResource;
use App\Http\Resources\PublicUserResource;
use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\Message;
use App\Models\MessageStar;
use App\Models\User;
use App\Services\Attachments;
use App\Services\ConversationService;
use App\Services\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * What people do with a message besides writing it: forward, star, pin, delete it just for
 * themselves, and see who got it.
 */
class MessageActionController extends Controller
{
    /** Pinned messages a chat can have at once. */
    private const MAX_PINS = 10;

    /** Chats a message can be forwarded to at once. */
    private const MAX_FORWARDS = 10;

    public function __construct(private readonly Realtime $realtime, private readonly ConversationService $conversations) {}

    public function forward(Request $request, Message $message, Attachments $attachments): JsonResponse
    {
        $user = $request->user();
        $this->requirePermission($request, Permission::ForwardMessages, __("Your role doesn't allow forwarding messages."));
        $ids = $request->validate([
            'conversation_ids' => ['required', 'array', 'min:1', 'max:'.self::MAX_FORWARDS],
            'conversation_ids.*' => ['integer', 'distinct'],
        ])['conversation_ids'];

        abort_unless(in_array($message->type, ['text', 'audio', 'image', 'video', 'file'], true), 422, __("This message can't be forwarded."));

        // Forwarding sends it again, so it needs the same permissions as sending it.
        foreach ($message->media->pluck('kind')->unique() as $kind) {
            match ($kind) {
                'voice' => $this->requirePermission($request, Permission::SendVoice, __("Your role doesn't allow sending voice messages.")),
                'file' => $this->requirePermission($request, Permission::SendFiles, __("Your role doesn't allow sending files.")),
                default => $this->requirePermission($request, Permission::SendMedia, __("Your role doesn't allow sending photos and videos.")),
            };
        }

        $targets = Conversation::findMany($ids);
        abort_if($targets->count() !== count($ids), 404);
        $targets->each(fn (Conversation $target) => Gate::authorize('send', $target));

        $copies = $targets->map(function (Conversation $target) use ($message, $user, $attachments) {
            $copy = $attachments->guard(fn (array &$stored) => DB::transaction(function () use ($target, $message, $user, $attachments, &$stored) {
                $copy = $target->messages()->create([
                    'sender_id' => $user->id,
                    'type' => $message->type,
                    'body' => $message->body,
                    'is_forwarded' => true,
                ]);
                foreach ($message->media as $media) {
                    $attachments->copy($media, $copy, $stored);
                }
                $copy->forceFill(['search_text' => $copy->searchText()])->saveQuietly();

                return $copy;
            }));
            $this->conversations->messageSent($copy, $user);

            return $copy;
        });

        return response()->json([
            'messages' => MessageResource::collection($copies->each->load(Message::RESOURCE_RELATIONS)),
        ], 201);
    }

    public function star(Request $request, Message $message): JsonResponse
    {
        $this->requirePermission($request, Permission::StarMessages, __("Your role doesn't allow starring messages."));
        MessageStar::firstOrCreate(['message_id' => $message->id, 'user_id' => $request->user()->id]);

        return $this->changedForMe($request, $message);
    }

    public function unstar(Request $request, Message $message): JsonResponse
    {
        MessageStar::where('message_id', $message->id)->where('user_id', $request->user()->id)->delete();

        return $this->changedForMe($request, $message);
    }

    /** Your starred messages from every chat, the latest starred first. */
    public function starred(Request $request): JsonResponse
    {
        $user = $request->user();
        $stars = MessageStar::query()
            ->where('user_id', $user->id)
            ->whereHas('message', fn ($message) => $message
                ->visibleTo($user)
                ->whereIn('conversation_id', ConversationParticipant::select('conversation_id')->where('user_id', $user->id)))
            ->with(array_map(fn ($relation) => "message.{$relation}", Message::RESOURCE_RELATIONS))
            ->orderByDesc('id')
            ->cursorPaginate(30);

        return response()->json([
            'messages' => MessageResource::collection(collect($stars->items())->pluck('message')),
            'next_cursor' => $stars->nextCursor()?->encode(),
        ]);
    }

    public function pin(Request $request, Message $message): JsonResponse
    {
        $this->requirePermission($request, Permission::PinMessages, __("Your role doesn't allow pinning messages."));

        if ($message->pinned_at === null) {
            abort_if(
                Message::where('conversation_id', $message->conversation_id)->whereNotNull('pinned_at')->count() >= self::MAX_PINS,
                422,
                __('A chat can have up to 10 pinned messages. Unpin one first.'),
            );
            $this->savePin($message, $request->user());
        }

        return $this->respond($message);
    }

    public function unpin(Request $request, Message $message): JsonResponse
    {
        $this->requirePermission($request, Permission::PinMessages, __("Your role doesn't allow pinning messages."));
        if ($message->pinned_at !== null) {
            $this->savePin($message, $request->user(), pin: false);
        }

        return $this->respond($message);
    }

    /** A chat's pinned messages, the latest pinned first. */
    public function pins(Request $request, Conversation $conversation): JsonResponse
    {
        return response()->json([
            'messages' => MessageResource::collection($conversation->messages()
                ->visibleTo($request->user())
                ->whereNotNull('pinned_at')
                ->with(Message::RESOURCE_RELATIONS)
                ->orderByDesc('pinned_at')->orderByDesc('id')
                ->get()),
        ]);
    }

    /** Deletes a message just for you. */
    public function hide(Request $request, Message $message): JsonResponse
    {
        $user = $request->user();
        $this->requirePermission($request, Permission::OrganizeChats, __("Your role doesn't allow this."));
        DB::table('message_hides')->insertOrIgnore(['message_id' => $message->id, 'user_id' => $user->id]);
        MessageStar::where('message_id', $message->id)->where('user_id', $user->id)->delete();
        $this->realtime->send([$user->id], 'message', [
            'conversation_id' => (int) $message->conversation_id, 'message_id' => (int) $message->id, 'user_id' => (int) $user->id, 'change' => 'deleted',
        ]);

        return response()->json(['message' => __('Message deleted for you.')]);
    }

    /**
     * Who your message has reached: each other person, with "sent", "delivered" or "seen".
     * As with ticks, "seen" needs both of you to share read receipts.
     */
    public function info(Request $request, Message $message): JsonResponse
    {
        $user = $request->user();
        abort_unless((int) $message->sender_id === (int) $user->id, 403, __('You can only see this for your own messages.'));
        $this->requirePermission($request, Permission::MessageStatus, __("Your role doesn't allow seeing message status."));

        $people = $message->conversation->participants()->whereKeyNot($user->id)->orderBy('name')->get();

        return response()->json([
            'people' => $people
                // Someone who joined later was never sent it.
                ->reject(fn (User $person) => $person->pivot->joined_at !== null && $person->pivot->joined_at > $message->created_at->toDateTimeString()
                    && ! $message->conversation->isPrivate())
                ->map(fn (User $person) => [
                    'user' => new PublicUserResource($person),
                    'status' => match (true) {
                        (int) $person->pivot->last_read_message_id >= $message->id && $person->sendsReadReceipts() && $user->sendsReadReceipts() => 'seen',
                        max((int) $person->pivot->last_delivered_message_id, (int) $person->pivot->last_read_message_id) >= $message->id => 'delivered',
                        default => 'sent',
                    },
                ])->values(),
        ]);
    }

    private function savePin(Message $message, User $by, bool $pin = true): void
    {
        // Pinning isn't editing: the message keeps its dates.
        Message::withoutTimestamps(fn () => $message->update(['pinned_at' => $pin ? now() : null, 'pinned_by' => $pin ? $by->id : null]));
        $this->realtime->messageChanged($message, $by, 'pinned');
    }

    /** Only this person's own devices need to know. */
    private function changedForMe(Request $request, Message $message): JsonResponse
    {
        $id = (int) $request->user()->id;
        $this->realtime->send([$id], 'message', [
            'conversation_id' => (int) $message->conversation_id, 'message_id' => (int) $message->id, 'user_id' => $id, 'change' => 'starred',
        ]);

        return $this->respond($message);
    }

    private function respond(Message $message): JsonResponse
    {
        return response()->json(['message' => new MessageResource($message->load(Message::RESOURCE_RELATIONS))]);
    }
}
