<?php

namespace App\Policies;

use App\Enums\Permission;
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
            // Not from before they joined.
            ->where(fn ($query) => $query->whereNull('cleared_message_id')->orWhere('cleared_message_id', '<', $media->message_id))
            ->exists();

        return $participates ? Response::allow() : Response::denyAsNotFound();
    }

    /**
     * Saving your text for a voice message.
     */
    public function transcribe(User $user, MessageMedia $media): Response
    {
        $view = $this->view($user, $media);

        if ($view->denied()) {
            return $view;
        }

        if ($media->kind !== 'voice') {
            return Response::denyAsNotFound();
        }

        return $user->hasPermission(Permission::TranscribeVoice)
            ? Response::allow()
            : Response::deny(__("Your role doesn't allow turning voice into text."));
    }
}
