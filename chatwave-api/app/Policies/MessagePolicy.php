<?php

namespace App\Policies;

use App\Models\ConversationParticipant;
use App\Models\Message;
use App\Models\User;
use Illuminate\Auth\Access\Response;
use Illuminate\Support\Facades\Gate;

class MessagePolicy
{
    /**
     * Anyone in the conversation, from when they joined it. Everyone else gets a 404, so ids can't be probed.
     */
    public function view(User $user, Message $message): Response
    {
        $participant = ConversationParticipant::query()
            ->where('conversation_id', $message->conversation_id)
            ->where('user_id', $user->getKey())
            ->first();

        // Not what they cleared, or what was said before they joined a group.
        return $participant && $message->id > (int) $participant->cleared_message_id
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    /**
     * Your own text, including the caption under photos and files.
     */
    public function update(User $user, Message $message): Response
    {
        return $this->isActiveAuthor($user, $message) && ($message->type === 'text' || ($message->body !== null && in_array($message->type, ['image', 'video', 'file'], true)))
            ? Response::allow()
            : Response::deny(__('You can only edit your own messages.'));
    }

    public function delete(User $user, Message $message): Response
    {
        return $this->isActiveAuthor($user, $message) && ! in_array($message->type, ['system', 'call'], true)
            ? Response::allow()
            : Response::deny(__('You can only delete your own messages.'));
    }

    /**
     * Reacting follows the same rules as sending: you're in the conversation, and in a
     * private one neither person has blocked the other. Notices from the system can't be
     * reacted to.
     */
    public function react(User $user, Message $message): Response
    {
        if (in_array($message->type, ['system', 'call'], true)) {
            return Response::deny(__("You can't react to this message."));
        }

        // Everyone in a group can react, also where only admins can write.
        return Gate::forUser($user)->inspect($message->conversation->isPrivate() ? 'send' : 'view', $message->conversation);
    }

    /**
     * Pinning shows for everyone, so it follows the rules for sending.
     */
    public function pin(User $user, Message $message): Response
    {
        if (in_array($message->type, ['system', 'call'], true)) {
            return Response::deny(__("You can't pin this message."));
        }

        return Gate::forUser($user)->inspect('send', $message->conversation);
    }

    /**
     * The sender, and still a member of the conversation.
     */
    private function isActiveAuthor(User $user, Message $message): bool
    {
        return (int) $message->sender_id === (int) $user->getKey()
            && ConversationParticipant::query()
                ->where('conversation_id', $message->conversation_id)
                ->where('user_id', $user->getKey())
                ->exists();
    }
}
