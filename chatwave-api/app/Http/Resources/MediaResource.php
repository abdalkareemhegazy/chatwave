<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MediaResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'file_name' => $this->file_name,
            'file_size' => $this->file_size,
            'mime_type' => $this->mime_type,
            // Private: fetched with the viewer's token, never a public link.
            'url' => $this->url,
            'duration_ms' => $this->duration_ms,
            'waveform' => $this->waveform,
        ];
    }
}
