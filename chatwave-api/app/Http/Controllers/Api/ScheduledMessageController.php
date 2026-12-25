<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\ScheduledMessage;
use App\Services\ScheduledMessages;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;

/** Your own scheduled messages; nobody else can see them. */
class ScheduledMessageController extends Controller
{
    /** Waiting messages one person can have in a chat. */
    private const MAX = 50;

    public function __construct(private readonly ScheduledMessages $scheduled) {}

    public function index(Request $request, Conversation $conversation): JsonResponse
    {
        $this->scheduled->sendDue($request->user());

        return response()->json([
            'scheduled' => $this->mine($request, $conversation)->orderBy('send_at')->get()->map($this->present(...)),
        ]);
    }

    public function store(Request $request, Conversation $conversation): JsonResponse
    {
        $this->requirePermission($request, Permission::ScheduleMessages, __("Your role doesn't allow scheduling messages."));
        $validated = $request->validate($this->rules('required'));
        abort_if($this->mine($request, $conversation)->count() >= self::MAX, 422, __('You have too many scheduled messages in this chat.'));

        $scheduled = ScheduledMessage::create([
            'conversation_id' => $conversation->id,
            'user_id' => $request->user()->id,
            'body' => $validated['body'],
            'send_at' => Carbon::parse($validated['send_at'])->utc(),
        ]);
        $this->scheduled->tell($scheduled);

        return response()->json(['scheduled' => $this->present($scheduled)], 201);
    }

    /** Changing it also gives one that couldn't be sent another chance. */
    public function update(Request $request, ScheduledMessage $scheduled): JsonResponse
    {
        $this->authorizeOwn($request, $scheduled);
        $this->requirePermission($request, Permission::ScheduleMessages, __("Your role doesn't allow scheduling messages."));
        $validated = $request->validate($this->rules('sometimes'));
        if (isset($validated['send_at'])) {
            $validated['send_at'] = Carbon::parse($validated['send_at'])->utc();
            $validated['failed_at'] = null;
        }
        $scheduled->update($validated);
        $this->scheduled->tell($scheduled);

        return response()->json(['scheduled' => $this->present($scheduled)]);
    }

    public function sendNow(Request $request, ScheduledMessage $scheduled): Response
    {
        $this->authorizeOwn($request, $scheduled);
        abort_unless($this->scheduled->send($scheduled), 409, __("This message can't be sent any more."));

        return response()->noContent();
    }

    public function destroy(Request $request, ScheduledMessage $scheduled): Response
    {
        $this->authorizeOwn($request, $scheduled);
        $scheduled->delete();
        $this->scheduled->tell($scheduled);

        return response()->noContent();
    }

    private function mine(Request $request, Conversation $conversation)
    {
        return ScheduledMessage::query()->where('conversation_id', $conversation->id)->where('user_id', $request->user()->id);
    }

    private function authorizeOwn(Request $request, ScheduledMessage $scheduled): void
    {
        abort_unless($scheduled->user_id === $request->user()->id, 404);
    }

    /**
     * @return array<string, list<string>>
     */
    private function rules(string $presence): array
    {
        return [
            'body' => [$presence, 'string', 'max:5000'],
            'send_at' => [$presence, 'date', 'after:now', 'before:+1 year'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function present(ScheduledMessage $scheduled): array
    {
        return [
            'id' => $scheduled->id,
            'conversation_id' => $scheduled->conversation_id,
            'body' => $scheduled->body,
            'send_at' => $scheduled->send_at->toISOString(),
            'has_failed' => $scheduled->failed_at !== null,
        ];
    }
}
