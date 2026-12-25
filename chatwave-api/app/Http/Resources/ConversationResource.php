<?php

namespace App\Http\Resources;

use App\Support\MessageReceipts;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;

class ConversationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $authUser = $request->user();

        // For private chats, get the other participant
        $otherParticipant = null;
        if ($this->type === 'private') {
            $otherParticipant = $this->participants
                ->where('id', '!=', $authUser->id)
                ->first();
        }

        $mine = $this->participants->firstWhere('id', $authUser->id)?->pivot;
        $time = fn (?string $value) => $value ? Carbon::parse($value)->toISOString() : null;

        // In a private chat: whether either person blocked the other.
        $iBlocked = $otherParticipant !== null && $authUser->hasBlocked($otherParticipant);
        $theyBlocked = $otherParticipant !== null && $authUser->isBlockedBy($otherParticipant);

        $isGroup = $this->type === 'group';
        $admin = $isGroup && $mine?->role === 'admin';

        return [
            'id' => $this->id,
            'type' => $this->type,
            'name' => $this->type === 'group'
                ? $this->group?->name
                : $otherParticipant?->name,
            'avatar' => $this->type === 'group'
                ? $this->group?->avatarUrl()
                : $otherParticipant?->avatarUrl(),
            'is_online' => $this->type === 'private'
                ? ! $theyBlocked && (bool) $otherParticipant?->isOnline()
                : null,
            'last_seen_at' => $this->type === 'private' && ! $theyBlocked
                ? $otherParticipant?->visibleLastSeenAt()?->toISOString()
                : null,
            'is_blocked' => $iBlocked,
            'can_message' => ! $iBlocked && ! $theyBlocked && (! $isGroup || $admin || ! $this->group?->only_admins_send),
            'last_message' => $this->latestMessage
                ? (new MessageResource($this->latestMessage))->withReceipts(MessageReceipts::for($this->resource, $authUser))
                : null,
            // New messages disappear after this many seconds (null: never), and whether you can change it.
            'disappear_after' => $this->disappear_after,
            'can_set_disappearing' => $isGroup ? $admin || ! $this->group?->only_admins_edit : ! $iBlocked && ! $theyBlocked,
            // How this person arranged the chat for themselves.
            'pinned_at' => $time($mine?->pinned_at),
            'archived_at' => $time($mine?->archived_at),
            'muted_until' => $time($mine?->muted_until),
            'unread_count' => (int) ($this->unread_count ?? 0),
            // An unread message names you.
            'is_mentioned' => (int) ($this->mention_count ?? 0) > 0,
            'participant' => $otherParticipant
                ? new PublicUserResource($otherParticipant)
                : null,
            'group' => $this->type === 'group' && $this->group
                ? [
                    'id' => $this->group->id,
                    'name' => $this->group->name,
                    'description' => $this->group->description,
                    'avatar' => $this->group->avatarUrl(),
                    'members_count' => $this->participants->count(),
                    'my_role' => $mine?->role,
                    'can_edit' => $admin || ! $this->group->only_admins_edit,
                    'only_admins_send' => (bool) $this->group->only_admins_send,
                    'only_admins_edit' => (bool) $this->group->only_admins_edit,
                ]
                : null,
            'created_at' => $this->created_at->toISOString(),
            'updated_at' => $this->updated_at->toISOString(),
        ];
    }
}
