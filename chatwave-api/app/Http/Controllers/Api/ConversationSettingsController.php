<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Http\Resources\ConversationResource;
use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Services\ConversationService;
use App\Services\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * How someone arranges a chat for themselves. Nobody else sees any of it.
 */
class ConversationSettingsController extends Controller
{
    public function __construct(private readonly ConversationService $conversations, private readonly Realtime $realtime) {}

    /** Pin, archive or mute ("muted_until": a time, or null for sound again). */
    public function update(Request $request, Conversation $conversation): JsonResponse
    {
        $this->allow($request);
        $validated = $request->validate([
            'pinned' => ['sometimes', 'boolean'],
            'archived' => ['sometimes', 'boolean'],
            'muted_until' => ['sometimes', 'nullable', 'date', 'after:now', 'before:2100-01-01'],
        ]);

        $changes = [];
        if (isset($validated['pinned'])) {
            $changes['pinned_at'] = $validated['pinned'] ? now() : null;
        }
        if (isset($validated['archived'])) {
            $changes['archived_at'] = $validated['archived'] ? now() : null;
            // An archived chat is out of the way, not at the top.
            if ($validated['archived']) {
                $changes['pinned_at'] = null;
            }
        }
        if (array_key_exists('muted_until', $validated)) {
            $changes['muted_until'] = $validated['muted_until'] ? Carbon::parse($validated['muted_until'])->setTimezone(config('app.timezone')) : null;
        }

        $this->save($request, $conversation, $changes);

        return response()->json([
            'conversation' => new ConversationResource($this->conversations->loadForUser($conversation, $request->user())),
        ]);
    }

    /** Removes the messages so far, just for this person. With "hide" the chat leaves their list too. */
    public function clear(Request $request, Conversation $conversation): JsonResponse
    {
        $this->allow($request);
        $newest = $conversation->messages()->withTrashed()->max('id');
        $this->save($request, $conversation, [
            'cleared_message_id' => $newest,
            'last_read_message_id' => $newest,
            'last_delivered_message_id' => $newest,
            ...($request->boolean('hide') ? ['hidden_at' => now(), 'pinned_at' => null, 'archived_at' => null] : []),
        ]);

        return response()->json(['message' => __('Chat cleared.')]);
    }

    private function allow(Request $request): void
    {
        $this->requirePermission($request, Permission::OrganizeChats, __("Your role doesn't allow organizing chats."));
    }

    /**
     * @param  array<string, mixed>  $changes
     */
    private function save(Request $request, Conversation $conversation, array $changes): void
    {
        ConversationParticipant::query()
            ->where('conversation_id', $conversation->id)
            ->where('user_id', $request->user()->id)
            ->firstOrFail()
            ->update($changes);
        $this->realtime->conversationChanged($conversation->id, [$request->user()->id]);
    }
}
