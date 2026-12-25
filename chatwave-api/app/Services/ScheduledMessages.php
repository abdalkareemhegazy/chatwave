<?php

namespace App\Services;

use App\Enums\Permission;
use App\Models\ConversationParticipant;
use App\Models\Message;
use App\Models\ScheduledMessage;
use App\Models\User;
use App\Support\Mentions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Sends scheduled messages when their time comes. Laravel's scheduler does it every minute
 * where it's running; apps that are open do it too, whenever they ask for their chats, so
 * it also works without one.
 */
class ScheduledMessages
{
    public function __construct(private readonly ConversationService $conversations, private readonly Realtime $realtime) {}

    /** Everything that's due, or only what's due in this person's chats. */
    public function sendDue(?User $user = null): void
    {
        ScheduledMessage::query()
            ->whereNull('failed_at')
            ->where('send_at', '<=', now())
            ->when($user, fn ($query) => $query->whereIn('conversation_id', ConversationParticipant::select('conversation_id')->where('user_id', $user->id)))
            ->orderBy('send_at')->orderBy('id')
            ->limit(100)
            ->get()
            ->each(fn (ScheduledMessage $scheduled) => $this->send($scheduled));
    }

    /** Null when it can't be sent any more, or something else is just sending it. */
    public function send(ScheduledMessage $scheduled): ?Message
    {
        $author = $scheduled->user;

        // The same rules as writing it now.
        if ($author->isSuspended() || ! $author->hasPermission(Permission::ScheduleMessages) || Gate::forUser($author)->denies('send', $scheduled->conversation)) {
            $scheduled->update(['failed_at' => now()]);
            $this->tell($scheduled);

            return null;
        }

        $message = DB::transaction(function () use ($scheduled, $author) {
            // Whoever deletes it sends it, so it can't go out twice.
            if (ScheduledMessage::query()->whereKey($scheduled->id)->delete() !== 1) {
                return null;
            }
            $message = $scheduled->conversation->messages()->create(['sender_id' => $author->id, 'type' => 'text', 'body' => $scheduled->body]);
            Mentions::save($message, $author);

            return $message;
        });
        if ($message) {
            $this->conversations->messageSent($message, $author);
            $this->tell($scheduled);
        }

        return $message;
    }

    /** The author's open apps look again. */
    public function tell(ScheduledMessage $scheduled): void
    {
        $this->realtime->send([$scheduled->user_id], 'scheduled', ['conversation_id' => $scheduled->conversation_id]);
    }
}
