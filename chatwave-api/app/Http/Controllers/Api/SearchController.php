<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Http\Resources\MessageResource;
use App\Models\ConversationParticipant;
use App\Models\Message;
use App\Support\SearchText;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Finds messages across all of your conversations, by what was written, by what was
 * said in voice messages (the text you'd see under them), and by the names of files.
 */
class SearchController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['required', 'string', 'min:2', 'max:100'],
            'conversation_id' => ['sometimes', 'integer'],
        ]);

        $user = $request->user();
        abort_unless($user->hasPermission(Permission::SearchMessages), 403, __("Your role doesn't allow searching messages."));

        $pattern = SearchText::pattern($validated['q']);
        if ($pattern === '%%') {
            return response()->json(['messages' => [], 'next_cursor' => null]);
        }

        $messages = Message::query()
            ->visibleTo($user)
            ->whereIn('conversation_id', ConversationParticipant::select('conversation_id')->where('user_id', $user->id))
            ->when($validated['conversation_id'] ?? null, fn ($query, $id) => $query->where('conversation_id', $id))
            ->where('type', '!=', 'system')
            ->where(function ($query) use ($pattern, $user) {
                $query->whereRaw("messages.search_text LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereHas('media.transcripts', fn ($transcripts) => $transcripts
                        ->whereRaw("voice_transcripts.search_text LIKE ? ESCAPE '!'", [$pattern])
                        // Your own text, or the sender's if you have none.
                        ->where(fn ($visible) => $visible
                            ->where('voice_transcripts.user_id', $user->id)
                            ->orWhere(fn ($sender) => $sender
                                ->whereColumn('voice_transcripts.user_id', 'messages.sender_id')
                                ->whereNotExists(fn ($own) => $own->from('voice_transcripts as mine')
                                    ->whereColumn('mine.message_media_id', 'voice_transcripts.message_media_id')
                                    ->where('mine.user_id', $user->id)))));
            })
            ->with(Message::RESOURCE_RELATIONS)
            ->orderByDesc('id')
            ->cursorPaginate(25);

        return response()->json([
            'messages' => MessageResource::collection($messages->items()),
            'next_cursor' => $messages->nextCursor()?->encode(),
        ]);
    }
}
