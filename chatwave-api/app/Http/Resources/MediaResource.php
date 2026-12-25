<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MediaResource extends JsonResource
{
    private ?int $senderId = null;

    /**
     * Who sent the message: a voice message shows their text unless the viewer has their own.
     */
    public function sentBy(int $senderId): static
    {
        $this->senderId = $senderId;

        return $this;
    }

    public function toArray(Request $request): array
    {
        // Conversation previews don't load the text.
        $transcript = $this->senderId !== null && $request->user() && $this->resource->relationLoaded('transcripts')
            ? $this->resource->transcriptFor($request->user(), $this->senderId)
            : null;

        return [
            'id' => $this->id,
            'kind' => $this->kind,
            'file_name' => $this->file_name,
            'file_size' => $this->file_size,
            'mime_type' => $this->mime_type,
            // Private: fetched with the viewer's token, never a public link.
            'url' => $this->url,
            'width' => $this->width,
            'height' => $this->height,
            'has_thumbnail' => $this->thumbnail_path !== null,
            'duration_ms' => $this->duration_ms,
            'waveform' => $this->waveform,
            // Null until someone whose text this person sees has converted it.
            'transcript' => $transcript ? new TranscriptResource($transcript) : null,
        ];
    }
}
