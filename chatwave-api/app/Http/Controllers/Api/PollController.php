<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Http\Resources\MessageResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\PollVote;
use App\Services\ConversationService;
use App\Services\Realtime;
use App\Support\MessageReceipts;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Questions people answer with a tap. */
class PollController extends Controller
{
    public function __construct(private readonly ConversationService $conversations, private readonly Realtime $realtime) {}

    public function store(Request $request, Conversation $conversation): JsonResponse
    {
        $this->requirePermission($request, Permission::CreatePolls, __("Your role doesn't allow creating polls."));
        $validated = $request->validate([
            'question' => ['required', 'string', 'max:255'],
            'options' => ['required', 'array', 'min:2', 'max:10'],
            'options.*' => ['required', 'string', 'max:100', 'distinct:ignore_case'],
            'multiple' => ['sometimes', 'boolean'],
            'anonymous' => ['sometimes', 'boolean'],
        ]);

        $message = DB::transaction(function () use ($request, $conversation, $validated) {
            $message = $conversation->messages()->create([
                'sender_id' => $request->user()->id,
                'type' => 'poll',
                'body' => $validated['question'],
                'data' => ['multiple' => (bool) ($validated['multiple'] ?? false), 'anonymous' => (bool) ($validated['anonymous'] ?? false), 'closed_at' => null],
            ]);
            foreach (array_values($validated['options']) as $position => $text) {
                $message->pollOptions()->create(['position' => $position, 'text' => $text]);
            }

            return $message;
        });
        $this->conversations->messageSent($message, $request->user());

        return $this->respond($request, $message, 201);
    }

    /** Your answer: replaces the one before; an empty list takes it back. */
    public function vote(Request $request, Message $message): JsonResponse
    {
        abort_unless($message->type === 'poll', 404);
        $ids = $request->validate(['option_ids' => ['present', 'array', 'max:10'], 'option_ids.*' => ['integer', 'distinct']])['option_ids'];
        $user = $request->user();

        DB::transaction(function () use ($message, $ids, $user) {
            // One at a time, so two quick taps can't both count.
            $poll = Message::query()->lockForUpdate()->findOrFail($message->id);
            abort_if($poll->data['closed_at'] ?? null, 409, __('This poll is closed.'));
            $options = $poll->pollOptions()->pluck('id');
            abort_if(collect($ids)->diff($options)->isNotEmpty() || (count($ids) > 1 && ! $poll->data['multiple']), 422, __('Choose one of the answers.'));

            PollVote::query()->whereIn('poll_option_id', $options->diff($ids))->where('user_id', $user->id)->delete();
            foreach ($ids as $id) {
                PollVote::firstOrCreate(['poll_option_id' => $id, 'user_id' => $user->id]);
            }
        });
        $this->realtime->messageChanged($message, $user, 'voted');

        return $this->respond($request, $message);
    }

    /** Ends the voting. Whoever made the poll can. */
    public function close(Request $request, Message $message): JsonResponse
    {
        abort_unless($message->type === 'poll', 404);
        abort_unless($message->sender_id === $request->user()->id, 403, __('Only the person who made the poll can close it.'));
        if (! $message->data['closed_at']) {
            $message->update(['data' => [...$message->data, 'closed_at' => now()->toISOString()]]);
            $this->realtime->messageChanged($message, $request->user(), 'voted');
        }

        return $this->respond($request, $message);
    }

    private function respond(Request $request, Message $message, int $status = 200): JsonResponse
    {
        $message->load(Message::RESOURCE_RELATIONS);
        $receipts = MessageReceipts::for($message->conversation->load('participants'), $request->user());

        return response()->json(['message' => (new MessageResource($message))->withReceipts($receipts)], $status);
    }
}
