<?php

namespace App\Support;

use App\Enums\Permission;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;

/**
 * How far the others in a chat have got, as the viewer may see it: the newest message
 * delivered to their apps, and the newest they've read. In a group, that's how far
 * everyone has got (the message info says who exactly).
 *
 * - Only people whose role has "messages.status" see message status at all.
 * - "Seen" needs both people to share read receipts: turning yours off also hides
 *   other people's from you (as in most messaging apps). Turning them off only works
 *   if your role allows it.
 */
final class MessageReceipts
{
    public function __construct(
        public readonly ?int $deliveredUpTo,
        public readonly ?int $readUpTo,
    ) {}

    /**
     * Null when the viewer's role doesn't include message status. Needs the conversation's participants loaded.
     */
    public static function for(Conversation $conversation, User $viewer): ?self
    {
        if (! $viewer->hasPermission(Permission::MessageStatus)) {
            return null;
        }

        $others = $conversation->participants->filter(fn (User $participant) => $participant->isNot($viewer));

        if ($others->isEmpty()) {
            return null;
        }

        $read = fn (User $person) => (int) $person->pivot?->last_read_message_id;
        $delivered = $others->min(fn (User $person) => max((int) $person->pivot?->last_delivered_message_id, $read($person)));
        // Someone who turned read receipts off doesn't hold back the others' in a group.
        $sharing = $viewer->sendsReadReceipts() ? $others->filter(fn (User $person) => $person->sendsReadReceipts()) : collect();
        // But nobody has seen what hasn't reached everyone.
        $seen = $sharing->isEmpty() ? 0 : min($delivered, $sharing->min($read));

        return new self($delivered ?: null, $seen ?: null);
    }

    /**
     * "sent", "delivered" or "seen" for the viewer's own messages; null for other people's.
     */
    public function statusOf(Message $message, User $viewer): ?string
    {
        if ($message->sender_id !== $viewer->id) {
            return null;
        }

        return match (true) {
            $this->readUpTo !== null && $message->id <= $this->readUpTo => 'seen',
            $this->deliveredUpTo !== null && $message->id <= $this->deliveredUpTo => 'delivered',
            default => 'sent',
        };
    }

    /**
     * @return array{delivered_up_to: int|null, read_up_to: int|null}
     */
    public function toArray(): array
    {
        return ['delivered_up_to' => $this->deliveredUpTo, 'read_up_to' => $this->readUpTo];
    }
}
