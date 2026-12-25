<?php

namespace App\Support;

use App\Enums\Permission;
use App\Models\Message;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * Finds the people named with @ in a group message, by their full name.
 */
final class Mentions
{
    /**
     * Saves who a message mentions (again, after an edit).
     */
    public static function save(Message $message, User $by): void
    {
        if ($message->conversation->isPrivate()) {
            return;
        }

        $message->mentions()->delete();
        if (! $by->hasPermission(Permission::MentionPeople) || ! str_contains((string) $message->body, '@')) {
            return;
        }

        $people = self::in((string) $message->body, $message->conversation->participants()->whereKeyNot($by->id)->get());
        $message->mentions()->createMany($people->map(fn (User $person) => ['user_id' => $person->id, 'name' => $person->name])->all());
    }

    /**
     * @param  Collection<int, User>  $people
     * @return Collection<int, User>
     */
    public static function in(string $text, Collection $people): Collection
    {
        // Longest names first, each taken out once found: "@Maya Okafor" isn't also "@Maya".
        return $people->groupBy('name')
            ->sortByDesc(fn ($same, string $name) => mb_strlen($name))
            ->filter(function ($same, string $name) use (&$text) {
                // Not the start of a longer word.
                $text = preg_replace('/@'.preg_quote($name, '/').'(?![\p{L}\p{N}])/u', ' ', $text, -1, $count) ?? $text;

                return $count > 0;
            })
            ->flatten(1)->values();
    }
}
