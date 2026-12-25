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
     * Anyone in the conversation. Everyone else gets a 404, so ids can't be probed.
     */
    public function view(User $user, Message $message): Response
    {
        return Gate::forUser($user)->inspect('view', $message->conversation);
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
        return $this->isActiveAuthor($user, $message) && $message->type !== 'system'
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
        if ($message->type === 'system') {
            return Response::deny(__("You can't react to this message."));
        }

        return Gate::forUser($user)->inspect('send', $message->conversation);
    }

    /**
     * Pinning shows for everyone, so it follows the rules for sending.
     */
    public function pin(User $user, Message $message): Response
    {
        if ($message->type === 'system') {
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
