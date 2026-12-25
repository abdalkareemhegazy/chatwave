<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Http\Resources\PublicUserResource;
use App\Models\Call;
use App\Models\CallSignal;
use App\Models\Conversation;
use App\Models\User;
use App\Services\CallService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\Rule;

class CallController extends Controller
{
    public function __construct(private readonly CallService $calls) {}

    public function store(Request $request, Conversation $conversation): JsonResponse
    {
        abort_unless($conversation->isPrivate(), 422, __('Calls work between two people for now.'));
        $validated = $request->validate(['kind' => ['required', Rule::in(['voice', 'video'])], 'device' => $this->device()]);
        $this->requirePermission($request, $validated['kind'] === 'video' ? Permission::VideoCalls : Permission::VoiceCalls, __("Your role doesn't allow this kind of call."));

        return $this->respond($request, $this->calls->start($conversation, $request->user(), $validated['kind'], $validated['device']), status: 201);
    }

    /** The call that's ringing or going on for this person, if any. */
    public function current(Request $request): JsonResponse
    {
        $call = $this->calls->activeFor($request->user())->first();

        // It has reached them: the caller hears it ring.
        if ($call && $call->status === 'ringing' && $call->callee_seen_at === null && $call->sideOf($request->user()) === 'callee') {
            $call->update(['callee_seen_at' => now()]);
            $this->calls->tell($call, $call->caller_id);
        }

        return $call ? $this->respond($request, $call) : response()->json(['call' => null]);
    }

    /** How the call is doing, and what the other app said since "after". Asked regularly while in a call. */
    public function show(Request $request, Call $call): JsonResponse
    {
        $this->authorizeCall($request, $call);
        $after = $request->validate(['after' => ['sometimes', 'integer', 'min:0']])['after'] ?? 0;
        $side = $call->sideOf($request->user());
        if ($call->isActive() && $request->query('device') === $call->{"{$side}_device"}) {
            $call->update(["{$side}_seen_at" => now()]);
        }
        $this->calls->endIfStale($call);

        return $this->respond($request, $call, (int) $after);
    }

    public function accept(Request $request, Call $call): JsonResponse
    {
        $this->authorizeCall($request, $call);
        $device = $request->validate(['device' => $this->device()])['device'];
        abort_unless($call->sideOf($request->user()) === 'callee', 404);
        abort_if($this->calls->endIfStale($call) || ! $this->calls->accept($call, $device), 409, __('This call is over, or was answered on another device.'));

        return $this->respond($request, $call);
    }

    public function end(Request $request, Call $call): JsonResponse
    {
        $this->authorizeCall($request, $call);
        $this->calls->end($call, $request->user());

        return $this->respond($request, $call->refresh());
    }

    /**
     * Hanging up as the tab closes. Browsers only send the simplest requests then, without
     * a login, so the address itself is signed for this person and call.
     */
    public function leave(Call $call, User $user): Response
    {
        abort_unless($call->involves($user), 404);
        $this->calls->end($call, $user);

        return response()->noContent();
    }

    /** Something for the other app: how to connect, or whether the camera is on. */
    public function signal(Request $request, Call $call): Response
    {
        $this->authorizeCall($request, $call);
        $validated = $request->validate([
            'type' => ['required', Rule::in(['offer', 'answer', 'candidates', 'state'])],
            'data' => ['required', 'array'],
            'device' => $this->device(),
        ]);
        $user = $request->user();
        abort_unless($call->status === 'ongoing' && $validated['device'] === $call->{$call->sideOf($user).'_device'}, 409, __('This call is over, or was answered on another device.'));
        abort_if(strlen((string) json_encode($validated['data'])) > 200_000 || $call->signals()->count() >= 2000, 422);

        $call->signals()->create(['user_id' => $user->id, 'type' => $validated['type'], 'data' => $validated['data']]);
        $this->calls->tell($call, $call->sideOf($user) === 'caller' ? $call->callee_id : $call->caller_id);

        return response()->noContent();
    }

    /** Only the two people in it: for anyone else it doesn't exist. */
    private function authorizeCall(Request $request, Call $call): void
    {
        abort_unless($call->involves($request->user()), 404);
    }

    /**
     * @return list<string>
     */
    private function device(): array
    {
        return ['required', 'string', 'min:8', 'max:40', 'alpha_dash'];
    }

    private function respond(Request $request, Call $call, int $after = 0, int $status = 200): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $side = $call->sideOf($user);

        return response()->json([
            'call' => [
                'id' => $call->id,
                'conversation_id' => $call->conversation_id,
                'kind' => $call->kind,
                'status' => $call->status,
                'side' => $side,
                'person' => new PublicUserResource($side === 'caller' ? $call->callee : $call->caller),
                // The other phone is ringing.
                'is_reached' => $call->callee_seen_at !== null,
                // Which of your devices is in it.
                'device' => $call->{"{$side}_device"},
                'answered_at' => $call->answered_at?->toISOString(),
            ],
            'signals' => $call->status === 'ongoing'
                ? $call->signals()->where('user_id', '!=', $user->id)->where('id', '>', $after)->orderBy('id')->get()
                    ->map(fn (CallSignal $signal) => ['id' => $signal->id, 'type' => $signal->type, 'data' => $signal->data])
                : [],
            'leave_url' => URL::temporarySignedRoute('calls.leave', now()->addDay(), ['call' => $call->id, 'user' => $user->id]),
            'ice_servers' => $this->calls->iceServers($user),
        ], $status);
    }
}
