<?php

namespace App\Http\Resources;

use App\Support\MessageReceipts;
use App\Support\PollSummary;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MessageResource extends JsonResource
{
    private ?MessageReceipts $receipts = null;

    /**
     * Include "status" (sent, delivered, seen) on the viewer's own messages.
     */
    public function withReceipts(?MessageReceipts $receipts): static
    {
        $this->receipts = $receipts;

        return $this;
    }

    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'conversation_id' => $this->conversation_id,
            'sender' => new PublicUserResource($this->whenLoaded('sender')),
            'type' => $this->type,
            'body' => $this->body,
            // What a notice in a group (type "system") says.
            'event' => $this->type === 'system' ? $this->data : null,
            // How a call went: "kind", "outcome" and "seconds".
            'call' => $this->type === 'call' ? $this->data : null,
            'poll' => $this->when($this->type === 'poll' && $this->relationLoaded('pollOptions'), fn () => PollSummary::of($this->resource, $request->user()?->id)),
            'mentions' => $this->whenLoaded('mentions', fn () => $this->mentions->map(fn ($mention) => ['id' => $mention->user_id, 'name' => $mention->name])),
            'reply_to' => $this->whenLoaded('replyTo', function () {
                return [
                    'id' => $this->replyTo->id,
                    // "audio" quotes have no body; the app shows "Voice message" instead.
                    'type' => $this->replyTo->type,
                    'body' => $this->replyTo->body,
                    'sender' => new PublicUserResource($this->replyTo->sender),
                ];
            }),
            'media' => $this->whenLoaded('media', fn () => $this->media
                ->map(fn ($media) => (new MediaResource($media))->sentBy($this->sender_id))),
            'reactions' => $this->whenLoaded('reactions', function () {
                return $this->reactions->groupBy('emoji')->map(function ($items, $emoji) {
                    return [
                        'emoji' => $emoji,
                        'count' => $items->count(),
                        'users' => PublicUserResource::collection($items->pluck('user')),
                    ];
                })->values();
            }),
            'status' => $this->receipts?->statusOf($this->resource, $request->user()),
            'is_forwarded' => (bool) $this->is_forwarded,
            // Only yours: nobody sees what others star.
            'is_starred' => $this->whenLoaded('stars', fn () => $this->stars->contains('user_id', $request->user()?->id)),
            'pinned_at' => $this->pinned_at?->toISOString(),
            // When it disappears, if it does.
            'expires_at' => $this->expires_at?->toISOString(),
            'is_edited' => $this->is_edited,
            'edited_at' => $this->edited_at?->toISOString(),
            'created_at' => $this->created_at->toISOString(),
            'deleted_at' => $this->deleted_at?->toISOString(),
        ];
    }
}
