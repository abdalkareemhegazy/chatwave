<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\MessageResource;
use App\Models\Message;
use App\Rules\SingleEmoji;
use App\Services\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Emoji reactions. Each person has at most one reaction per message: choosing another
 * emoji replaces it. Who may react is decided by MessagePolicy on the routes.
 */
class ReactionController extends Controller
{
    public function __construct(private readonly Realtime $realtime) {}

    public function update(Request $request, Message $message): JsonResponse
    {
        $emoji = $request->validate([
            'emoji' => ['required', 'string', new SingleEmoji],
        ])['emoji'];

        // Replace rather than look the old one up by emoji: some database collations
        // treat all emoji as equal, so emoji are never compared in SQL.
        DB::transaction(function () use ($request, $message, $emoji) {
            $message->reactions()->where('user_id', $request->user()->id)->delete();
            $message->reactions()->create(['user_id' => $request->user()->id, 'emoji' => $emoji]);
        });

        return $this->respond($request, $message);
    }

    public function destroy(Request $request, Message $message): JsonResponse
    {
        $message->reactions()->where('user_id', $request->user()->id)->delete();

        return $this->respond($request, $message);
    }

    private function respond(Request $request, Message $message): JsonResponse
    {
        $this->realtime->messageChanged($message, $request->user(), 'reacted');

        return response()->json([
            'message' => new MessageResource($message->load(Message::RESOURCE_RELATIONS)),
        ]);
    }
}
