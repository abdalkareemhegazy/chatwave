<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MessageMedia;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Downloads a message's file (a voice recording). Only the conversation's participants get
 * it (MessageMediaPolicy on the route), so the app fetches it with the viewer's token
 * rather than linking to it. Files never change, so the app may keep them.
 */
class MediaController extends Controller
{
    public function show(MessageMedia $media): StreamedResponse
    {
        $disk = Storage::disk(MessageMedia::DISK);

        abort_unless($disk->exists($media->file_path), 404);

        return $disk->response($media->file_path, $media->file_name, [
            'Content-Type' => $media->mime_type,
            'Cache-Control' => 'private, max-age=31536000, immutable',
        ]);
    }
}
