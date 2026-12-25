<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Http\Requests\Conversations\StoreConversationRequest;
use App\Http\Resources\ConversationResource;
use App\Models\Conversation;
use App\Models\User;
use App\Services\ConversationService;
use App\Services\ExpiredMessages;
use App\Services\GroupService;
use App\Services\ScheduledMessages;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * Access is enforced by ConversationPolicy on the routes (see routes/api.php).
 */
class ConversationController extends Controller
{
    /** A day, a week, or 90 days. */
    private const DISAPPEAR_AFTER = [86_400, 604_800, 7_776_000];

    public function __construct(protected ConversationService $conversationService) {}

    public function index(Request $request, ScheduledMessages $scheduled, ExpiredMessages $expired): JsonResponse
    {
        $expired->purgeNowAndThen();
        $scheduled->sendDue($request->user());

        // The app polls this list while it's open: whatever it lists has been delivered.
        $this->conversationService->markDelivered($request->user());

        $conversations = $this->conversationService
            ->getConversationsForUser($request->user());

        return response()->json([
            'conversations' => ConversationResource::collection($conversations),
        ]);
    }

    /** How long new messages stay. Everyone in the chat is told. */
    public function setDisappearing(Request $request, Conversation $conversation, GroupService $groups): JsonResponse
    {
        Gate::authorize($conversation->isPrivate() ? 'send' : 'edit', $conversation);
        $this->requirePermission($request, Permission::DisappearingMessages, __("Your role doesn't allow setting disappearing messages."));
        $seconds = $request->validate(['seconds' => ['present', 'nullable', 'integer', Rule::in(self::DISAPPEAR_AFTER)]])['seconds'];

        if ($seconds !== $conversation->disappear_after) {
            $conversation->update(['disappear_after' => $seconds]);
            $groups->notice($conversation, $request->user(), 'disappearing', extra: ['seconds' => $seconds]);
        }

        return response()->json([
            'conversation' => new ConversationResource($this->conversationService->loadForUser($conversation, $request->user())),
        ]);
    }

    public function store(StoreConversationRequest $request): JsonResponse
    {
        $otherUser = User::findOrFail($request->integer('user_id'));

        // Someone who blocked you won't see a new conversation from you appear.
        abort_if($request->user()->isBlockedBy($otherUser), 403, __("You can't message this person."));

        $conversation = $this->conversationService
            ->findOrCreatePrivateConversation($request->user(), $otherUser);

        $this->conversationService->loadForUser($conversation, $request->user());

        return response()->json([
            'conversation' => new ConversationResource($conversation),
        ], $conversation->wasRecentlyCreated ? 201 : 200);
    }

    public function show(Request $request, Conversation $conversation): JsonResponse
    {
        $this->conversationService->loadForUser($conversation, $request->user());

        return response()->json([
            'conversation' => new ConversationResource($conversation),
        ]);
    }

    /**
     * Leave a group conversation.
     */
    public function destroy(Request $request, Conversation $conversation, GroupService $groups): JsonResponse
    {
        $groups->leave($conversation, $request->user());

        return response()->json([
            'message' => __('Left conversation successfully.'),
        ]);
    }
}
