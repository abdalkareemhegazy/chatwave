<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\TranscriptResource;
use App\Models\MessageMedia;
use App\Models\VoiceTranscript;
use App\Services\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Saves the text of a voice message. The app converts speech on the person's own device
 * and sends the result here, so it's there on their other devices and can be searched.
 * MessageMediaPolicy decides who may ("transcribe").
 */
class TranscriptController extends Controller
{
    public function update(Request $request, MessageMedia $media, Realtime $realtime): JsonResponse
    {
        $data = $request->validate([
            // Empty when there was no speech to hear.
            'text' => ['present', 'nullable', 'string', 'max:20000'],
            'language' => ['required', 'string', 'max:10', 'regex:/^[a-z]{2,3}$/'],
            'words' => ['nullable', 'array', 'max:3000'],
            'words.*' => ['array', 'size:3'],
            'words.*.0' => ['required', 'string', 'max:200'],
            'words.*.1' => ['required', 'integer', 'min:0'],
            'words.*.2' => ['required', 'integer', 'min:0'],
        ]);

        $transcript = VoiceTranscript::updateOrCreate(
            ['message_media_id' => $media->id, 'user_id' => $request->user()->id],
            ['text' => $data['text'] ?? '', 'language' => $data['language'], 'words' => $data['words'] ?? null],
        );

        // The sender's text is what everyone else sees.
        if ($media->message->sender_id === $request->user()->id) {
            $realtime->messageChanged($media->message, $request->user(), 'edited');
        }

        return response()->json(['transcript' => new TranscriptResource($transcript)]);
    }
}
