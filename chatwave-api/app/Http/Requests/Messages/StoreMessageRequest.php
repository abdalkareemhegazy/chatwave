<?php

namespace App\Http\Requests\Messages;

use App\Enums\Permission;
use App\Models\Conversation;
use Illuminate\Auth\Access\Response;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * A message is text ("body"), a voice recording ("audio" with its length), or up to ten
 * finished uploads ("attachments") with "body" as their caption. Any of them may quote an earlier message of the same conversation ("reply_to_id").
 */
class StoreMessageRequest extends FormRequest
{
    /** Longest voice message, in milliseconds (5 minutes). */
    public const MAX_VOICE_MS = 300_000;

    /** Largest recording, in kilobytes. Five minutes of speech is usually well under 2 MB. */
    public const MAX_VOICE_KB = 6144;

    /**
     * What browsers record: WebM or Ogg (Opus), or MP4 (AAC) in Safari. Audio-only WebM
     * and MP4 files are detected as their video types, so those are listed too.
     */
    public const VOICE_MIME_TYPES = [
        'audio/webm', 'video/webm',
        'audio/ogg', 'application/ogg',
        'audio/mp4', 'video/mp4', 'audio/x-m4a', 'audio/aac',
        'audio/mpeg', 'audio/wav', 'audio/x-wav',
    ];

    /** Most photos, videos or files in one message. */
    public const MAX_ATTACHMENTS = 10;

    public function authorize(): Response
    {
        // Participation is enforced on the route (can:send,conversation).
        return $this->hasFile('audio') && ! $this->user()->hasPermission(Permission::SendVoice)
            ? Response::deny(__("Your role doesn't allow sending voice messages."))
            : Response::allow();
    }

    public function rules(): array
    {
        /** @var Conversation $conversation */
        $conversation = $this->route('conversation');

        return [
            'body' => ['required_without_all:audio,attachments', 'prohibits:audio', 'nullable', 'string', 'max:5000'],
            'audio' => ['prohibits:attachments', 'file', 'mimetypes:'.implode(',', self::VOICE_MIME_TYPES), 'max:'.self::MAX_VOICE_KB],
            'duration_ms' => ['required_with:audio', 'integer', 'min:1', 'max:'.self::MAX_VOICE_MS],
            // Loudness over time, for drawing the waveform: up to 64 numbers from 0 to 100.
            'waveform' => ['nullable', 'array', 'max:64'],
            'waveform.*' => ['integer', 'between:0,100'],
            'attachments' => ['array', 'min:1', 'max:'.self::MAX_ATTACHMENTS],
            'attachments.*.upload_id' => ['required', 'string', 'distinct'],
            // Send a photo or video as a plain file.
            'attachments.*.as_file' => ['boolean'],
            // What the app measured, and a small JPEG (base64) to show while the rest loads.
            'attachments.*.width' => ['nullable', 'integer', 'between:1,20000'],
            'attachments.*.height' => ['nullable', 'integer', 'between:1,20000'],
            'attachments.*.duration_ms' => ['nullable', 'integer', 'min:0', 'max:86400000'],
            'attachments.*.thumbnail' => ['nullable', 'string', 'max:300000'],
            'reply_to_id' => [
                'nullable',
                'integer',
                // Must be a live message in this same conversation; otherwise the reply
                // preview would expose messages from conversations the sender isn't in.
                Rule::exists('messages', 'id')
                    ->where('conversation_id', $conversation->id)
                    ->whereNull('deleted_at'),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'body.required_without_all' => __('Message cannot be empty.'),
            'body.prohibits' => __('Send text or a voice message, not both.'),
            'attachments.max' => __('You can send up to 10 at once.'),
            'audio.mimetypes' => __("That recording's format isn't supported."),
            'audio.max' => __('That recording is too large.'),
            'audio.uploaded' => __('That recording is too large.'),
            'duration_ms.max' => __('Voice messages can be up to 5 minutes long.'),
            'reply_to_id.exists' => __('You can only reply to a message in this conversation.'),
        ];
    }
}
