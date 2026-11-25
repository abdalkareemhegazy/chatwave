<?php

namespace App\Policies;

use App\Models\ConversationParticipant;
use App\Models\Message;
use App\Models\MessageMedia;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class MessageMediaPolicy
{
    /**
     * Only people in the conversation, and only while the message exists. Everyone else
     * gets a 404, so file ids can't be probed.
     */
    public function view(User $user, MessageMedia $media): Response
    {
        // Deleted messages are left out by the model's soft-delete scope.
        $conversationId = Message::query()->whereKey($media->message_id)->value('conversation_id');

        $participates = $conversationId !== null && ConversationParticipant::query()
            ->where('conversation_id', $conversationId)
            ->where('user_id', $user->getKey())
            ->exists();

        return $participates ? Response::allow() : Response::denyAsNotFound();
    }
}
