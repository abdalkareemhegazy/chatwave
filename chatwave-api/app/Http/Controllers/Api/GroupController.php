<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Http\Resources\ConversationResource;
use App\Http\Resources\PublicUserResource;
use App\Models\Conversation;
use App\Models\Group;
use App\Models\User;
use App\Services\ConversationService;
use App\Services\GroupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;

/**
 * Groups are addressed by their conversation. ConversationPolicy decides on the routes who
 * may "edit" (name, photo, adding people) and "manage" (admins, links, settings).
 */
class GroupController extends Controller
{
    public function __construct(private readonly GroupService $groups, private readonly ConversationService $conversations) {}

    public function store(Request $request): JsonResponse
    {
        $this->requirePermission($request, Permission::CreateGroups, __("Your role doesn't allow creating groups."));
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:500'],
            ...$this->userIds(),
        ]);
        $conversation = $this->groups->create($request->user(), $validated['name'], $validated['description'] ?? null, $validated['user_ids']);

        return $this->respond($request, $conversation, 201);
    }

    public function update(Request $request, Conversation $conversation): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:80'],
            'description' => ['sometimes', 'nullable', 'string', 'max:500'],
        ]);
        $group = $conversation->group;
        $group->update($validated);

        if ($group->wasChanged('name')) {
            $this->groups->notice($conversation, $request->user(), 'renamed', extra: ['name' => $group->name]);
        }
        if ($group->wasChanged('description')) {
            $this->groups->notice($conversation, $request->user(), 'description');
        }

        return $this->respond($request, $conversation);
    }

    /** What members may do. */
    public function settings(Request $request, Conversation $conversation): JsonResponse
    {
        $validated = $request->validate([
            'only_admins_send' => ['sometimes', 'boolean'],
            'only_admins_edit' => ['sometimes', 'boolean'],
        ]);
        $conversation->group->update($validated);
        foreach (['only_admins_send', 'only_admins_edit'] as $setting) {
            if ($conversation->group->wasChanged($setting)) {
                $this->groups->notice($conversation, $request->user(), $setting, extra: ['on' => $conversation->group->{$setting}]);
            }
        }

        return $this->respond($request, $conversation);
    }

    public function updateAvatar(Request $request, Conversation $conversation): JsonResponse
    {
        $request->validate([
            'avatar' => ['required', File::image()->types(['jpg', 'jpeg', 'png', 'webp'])->max('2mb')],
        ], ['avatar.max' => __('The photo must be 2 MB or smaller.')]);

        $this->setAvatar($request, $conversation, $request->file('avatar')->store('avatars', 'public'));

        return $this->respond($request, $conversation);
    }

    public function destroyAvatar(Request $request, Conversation $conversation): JsonResponse
    {
        if ($conversation->group->avatar) {
            $this->setAvatar($request, $conversation, null);
        }

        return $this->respond($request, $conversation);
    }

    /** Everyone in the group: admins first, then by name. Admins also get the invite link. */
    public function members(Request $request, Conversation $conversation): JsonResponse
    {
        abort_if($conversation->isPrivate(), 404);

        return response()->json([
            'members' => $conversation->participants
                ->sortBy([fn ($a, $b) => ($b->pivot->role === 'admin') <=> ($a->pivot->role === 'admin'), fn ($a, $b) => strcoll(Str::lower($a->name), Str::lower($b->name))])
                ->values()
                ->map(fn (User $person) => ['user' => new PublicUserResource($person), 'role' => $person->pivot->role]),
            'invite' => $conversation->roleOf($request->user()) === 'admin' ? $conversation->group->invite_link : null,
        ]);
    }

    public function addMembers(Request $request, Conversation $conversation): JsonResponse
    {
        $this->groups->add($conversation, $request->user(), $request->validate($this->userIds())['user_ids']);

        return $this->respond($request, $conversation);
    }

    public function updateMember(Request $request, Conversation $conversation, User $user): JsonResponse
    {
        $role = $request->validate(['role' => ['required', Rule::in(['admin', 'member'])]])['role'];
        $this->checkMember($request, $conversation, $user);
        $this->groups->setRole($conversation, $request->user(), $user, $role);

        return $this->respond($request, $conversation);
    }

    public function removeMember(Request $request, Conversation $conversation, User $user): JsonResponse
    {
        $this->checkMember($request, $conversation, $user);
        $this->groups->remove($conversation, $request->user(), $user);

        return $this->respond($request, $conversation);
    }

    /** A new link; one from before stops working. */
    public function storeInvite(Request $request, Conversation $conversation): JsonResponse
    {
        $this->requirePermission($request, Permission::InviteToGroups, __("Your role doesn't allow invite links."));
        $conversation->group->update(['invite_link' => Str::random(24)]);

        return response()->json(['invite' => $conversation->group->invite_link]);
    }

    public function destroyInvite(Conversation $conversation): JsonResponse
    {
        $conversation->group->update(['invite_link' => null]);

        return response()->json(['invite' => null]);
    }

    /** What someone with a link sees before joining. */
    public function showInvite(Request $request, string $token): JsonResponse
    {
        $group = $this->invited($token);

        return response()->json(['group' => [
            'conversation_id' => $group->conversation_id,
            'name' => $group->name,
            'description' => $group->description,
            'avatar' => $group->avatarUrl(),
            'members_count' => $group->conversation->participants()->count(),
            'is_member' => $group->conversation->hasParticipant($request->user()),
        ]]);
    }

    public function join(Request $request, string $token): JsonResponse
    {
        $conversation = $this->invited($token)->conversation;
        $this->groups->joinByLink($conversation, $request->user());

        return $this->respond($request, $conversation);
    }

    private function invited(string $token): Group
    {
        return Group::where('invite_link', $token)->first()
            ?? abort(404, __("This invite link doesn't work any more. Ask for a new one."));
    }

    private function checkMember(Request $request, Conversation $conversation, User $user): void
    {
        abort_unless($conversation->hasParticipant($user), 404);
        abort_if($user->is($request->user()), 422, __("You can't do this to yourself. You can leave the group instead."));
    }

    private function setAvatar(Request $request, Conversation $conversation, ?string $path): void
    {
        $previous = $conversation->group->avatar;
        $conversation->group->update(['avatar' => $path]);
        if ($previous) {
            Storage::disk('public')->delete($previous);
        }
        $this->groups->notice($conversation, $request->user(), $path ? 'photo' : 'photo_removed');
    }

    /**
     * @return array<string, mixed>
     */
    private function userIds(): array
    {
        return [
            'user_ids' => ['required', 'array', 'min:1', 'max:'.(GroupService::MAX_MEMBERS - 1)],
            'user_ids.*' => ['integer', 'distinct'],
        ];
    }

    private function respond(Request $request, Conversation $conversation, int $status = 200): JsonResponse
    {
        return response()->json([
            'conversation' => new ConversationResource($this->conversations->loadForUser($conversation->refresh(), $request->user())),
        ], $status);
    }
}
