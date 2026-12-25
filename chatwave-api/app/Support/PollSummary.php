<?php

namespace App\Support;

use App\Http\Resources\PublicUserResource;
use App\Models\Message;
use App\Models\PollOption;

class PollSummary
{
    /**
     * How a poll stands. Who chose what is left out of anonymous ones, for everyone.
     *
     * @return array<string, mixed>
     */
    public static function of(Message $message, ?int $viewerId): array
    {
        $votes = $message->pollOptions->flatMap->votes;

        return [
            'multiple' => $message->data['multiple'],
            'anonymous' => $message->data['anonymous'],
            'is_closed' => $message->data['closed_at'] !== null,
            'voters' => $votes->unique('user_id')->count(),
            'options' => $message->pollOptions->map(fn (PollOption $option) => [
                'id' => $option->id,
                'text' => $option->text,
                'votes' => $option->votes->count(),
                'is_mine' => $option->votes->contains('user_id', $viewerId),
                'people' => $message->data['anonymous'] ? [] : PublicUserResource::collection($option->votes->pluck('user')),
            ]),
        ];
    }
}
