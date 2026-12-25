<?php

namespace App\Services;

use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\MessageMedia;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Making groups and who's in them. Every change leaves a notice in the chat.
 */
class GroupService
{
    public const MAX_MEMBERS = 256;

    public function __construct(private readonly ConversationService $conversations, private readonly Realtime $realtime) {}

    /**
     * @param  list<int>  $userIds
     */
    public function create(User $by, string $name, ?string $description, array $userIds): Conversation
    {
        $people = $this->peopleToAdd($by, $userIds, 1);

        return DB::transaction(function () use ($by, $name, $description, $people) {
            $conversation = Conversation::create(['type' => 'group', 'created_by' => $by->id]);
            $conversation->group()->create(['name' => $name, 'description' => $description]);
            $conversation->participants()->attach($by->id, ['role' => 'admin', 'joined_at' => now()]);
            $conversation->participants()->attach($people->modelKeys(), ['role' => 'member', 'joined_at' => now()]);
            $this->notice($conversation, $by, 'created', extra: ['name' => $name]);

            return $conversation;
        });
    }

    /**
     * @param  list<int>  $userIds
     */
    public function add(Conversation $conversation, User $by, array $userIds): void
    {
        $present = $conversation->participants()->pluck('users.id')->map(intval(...))->all();
        $people = $this->peopleToAdd($by, array_values(array_diff($userIds, $present)), count($present));
        if ($people->isEmpty()) {
            return;
        }

        $this->join($conversation, $people);
        $this->notice($conversation, $by, 'added', $people);
    }

    public function joinByLink(Conversation $conversation, User $user): void
    {
        if ($conversation->hasParticipant($user)) {
            return;
        }
        $this->checkSize($conversation->participants()->count() + 1);
        $this->join($conversation, new Collection([$user]));
        $this->notice($conversation, $user, 'joined');
    }

    public function remove(Conversation $conversation, User $by, User $person): void
    {
        $conversation->participants()->detach($person->id);
        $this->notice($conversation, $by, 'removed', new Collection([$person]));
        // Their app takes the chat off its list.
        $this->realtime->conversationChanged($conversation->id, [$person->id]);
    }

    /**
     * A group always keeps an admin: when the last one leaves, whoever has been in it the
     * longest takes over. When nobody is left the group is deleted.
     */
    public function leave(Conversation $conversation, User $user): void
    {
        $conversation->participants()->detach($user->id);
        $remaining = ConversationParticipant::query()->where('conversation_id', $conversation->id)->orderBy('joined_at')->orderBy('id')->with('user')->get();

        if ($remaining->isEmpty()) {
            $this->delete($conversation);

            return;
        }

        $this->notice($conversation, $user, 'left');
        if (! $remaining->contains('role', 'admin')) {
            $remaining->first()->update(['role' => 'admin']);
            $this->notice($conversation, $remaining->first()->user, 'became_admin');
        }
        $this->realtime->conversationChanged($conversation->id, [$user->id]);
    }

    public function setRole(Conversation $conversation, User $by, User $person, string $role): void
    {
        if ($conversation->roleOf($person) === $role) {
            return;
        }
        $conversation->participants()->updateExistingPivot($person->id, ['role' => $role]);
        $this->notice($conversation, $by, $role === 'admin' ? 'made_admin' : 'removed_admin', new Collection([$person]));
    }

    /**
     * A line in the chat about what happened. It holds the event, not a sentence: each app
     * says it in its own language.
     *
     * @param  Collection<int, User>|null  $about
     * @param  array<string, mixed>  $extra
     */
    public function notice(Conversation $conversation, User $by, string $event, ?Collection $about = null, array $extra = []): void
    {
        $message = $conversation->messages()->create([
            'sender_id' => $by->id,
            'type' => 'system',
            'data' => [
                'type' => $event,
                'people' => $about?->map(fn (User $person) => ['id' => (int) $person->id, 'name' => $person->name])->values()->all() ?? [],
                ...$extra,
            ],
        ]);
        $this->conversations->messageSent($message, $by);
        $this->realtime->conversationChanged($conversation->id);
    }

    /**
     * New people start with an empty chat: what was said before they came isn't theirs.
     *
     * @param  Collection<int, User>  $people
     */
    private function join(Conversation $conversation, Collection $people): void
    {
        $newest = $conversation->messages()->withTrashed()->max('id');
        $conversation->participants()->attach($people->pluck('id')->all(), [
            'role' => 'member',
            'joined_at' => now(),
            'cleared_message_id' => $newest,
            'last_read_message_id' => $newest,
            'last_delivered_message_id' => $newest,
        ]);
    }

    /**
     * @param  list<int>  $userIds
     * @return \Illuminate\Database\Eloquent\Collection<int, User>
     */
    private function peopleToAdd(User $by, array $userIds, int $present): Collection
    {
        $people = User::query()->whereKey($userIds)->whereKeyNot($by->id)->whereNull('suspended_at')->get();
        $refused = $people->filter(fn (User $person) => $by->hasBlocked($person) || $by->isBlockedBy($person));
        if ($refused->isNotEmpty()) {
            throw ValidationException::withMessages(['user_ids' => __("You can't add :names.", ['names' => $refused->pluck('name')->join(__(', '))])]);
        }
        $this->checkSize($present + $people->count());

        return $people;
    }

    private function checkSize(int $members): void
    {
        abort_if($members > self::MAX_MEMBERS, 422, __('A group can have up to :max people.', ['max' => self::MAX_MEMBERS]));
    }

    private function delete(Conversation $conversation): void
    {
        $files = MessageMedia::query()
            ->whereIn('message_id', $conversation->messages()->withTrashed()->select('id'))
            ->get()->flatMap(fn (MessageMedia $media) => $media->paths())->all();
        $avatar = $conversation->group?->avatar;

        $conversation->delete();
        Storage::disk(MessageMedia::DISK)->delete($files);
        if ($avatar) {
            Storage::disk('public')->delete($avatar);
        }
    }
}
