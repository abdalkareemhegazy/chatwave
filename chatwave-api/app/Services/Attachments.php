<?php

namespace App\Services;

use App\Models\Message;
use App\Models\MessageMedia;
use App\Models\Upload;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * Turns finished uploads into a message's files. What a file is gets decided here by
 * looking inside it, never by its name or what the app said.
 */
class Attachments
{
    /** Pictures every browser shows. */
    private const IMAGES = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];

    /** Videos browsers play. */
    private const VIDEOS = ['video/mp4' => 'mp4', 'video/webm' => 'webm', 'video/quicktime' => 'mov', 'video/x-m4v' => 'mp4'];

    /** Largest small picture, in bytes. */
    private const MAX_THUMBNAIL = 200_000;

    /**
     * "image", "video" or "file".
     *
     * @return array{kind: string, mime_type: string, width: int|null, height: int|null}
     */
    public function inspect(Upload $upload, bool $asFile): array
    {
        $path = Storage::disk(MessageMedia::DISK)->path($upload->path());
        $mimeType = (new \finfo(FILEINFO_MIME_TYPE))->file($path) ?: 'application/octet-stream';
        $file = ['kind' => 'file', 'mime_type' => $mimeType, 'width' => null, 'height' => null];

        if ($asFile) {
            return $file;
        }
        if (isset(self::IMAGES[$mimeType]) && ($size = @getimagesize($path)) && $size[0] > 0 && $size[1] > 0) {
            return ['kind' => 'image', 'mime_type' => $mimeType, 'width' => $size[0], 'height' => $size[1]];
        }
        if (isset(self::VIDEOS[$mimeType])) {
            return [...$file, 'kind' => 'video'];
        }

        return $file;
    }

    /**
     * Moves the file out of the uploads and records it. Paths of everything it stores are
     * added to $stored, so a failure later can clean up.
     *
     * @param  array{kind: string, mime_type: string, width: int|null, height: int|null}  $info
     * @param  array<string, mixed>  $details  what the app measured: width, height, duration_ms, thumbnail
     * @param  list<string>  $stored
     */
    public function attach(Message $message, Upload $upload, array $info, array $details, array &$stored): MessageMedia
    {
        $disk = Storage::disk(MessageMedia::DISK);
        $extension = self::IMAGES[$info['mime_type']] ?? self::VIDEOS[$info['mime_type']] ?? 'bin';
        $path = 'media/'.Str::random(40).'.'.$extension;
        abort_unless($disk->copy($upload->path(), $path), 500, __('The file could not be saved.'));
        $stored[] = $path;

        $visual = $info['kind'] !== 'file';
        $thumbnail = $visual ? $this->thumbnail($details['thumbnail'] ?? null) : null;
        $thumbnailPath = null;
        if ($thumbnail !== null) {
            $thumbnailPath = 'media/'.Str::random(40).'-small.jpg';
            $disk->put($thumbnailPath, $thumbnail);
            $stored[] = $thumbnailPath;
        }

        return $message->media()->create([
            'kind' => $info['kind'],
            'file_path' => $path,
            'file_name' => $upload->name,
            'file_size' => $upload->size,
            'mime_type' => $info['mime_type'],
            // Only the app can measure a video.
            'width' => $info['width'] ?? ($visual ? $details['width'] ?? null : null),
            'height' => $info['height'] ?? ($visual ? $details['height'] ?? null : null),
            'duration_ms' => $info['kind'] === 'video' ? $details['duration_ms'] ?? null : null,
            'thumbnail_path' => $thumbnailPath,
        ]);
    }

    /**
     * A copy of a message's file for another message, so deleting one leaves the other.
     *
     * @param  list<string>  $stored
     */
    public function copy(MessageMedia $media, Message $message, array &$stored): MessageMedia
    {
        $disk = Storage::disk(MessageMedia::DISK);
        $duplicate = function (string $path) use ($disk, &$stored): string {
            $copy = dirname($path).'/'.Str::random(40).'.'.pathinfo($path, PATHINFO_EXTENSION);
            abort_unless($disk->copy($path, $copy), 500, __('The file could not be saved.'));

            return $stored[] = $copy;
        };

        $copy = $media->replicate()->forceFill([
            'message_id' => $message->id,
            'file_path' => $duplicate($media->file_path),
            'thumbnail_path' => $media->thumbnail_path ? $duplicate($media->thumbnail_path) : null,
        ]);
        $copy->save();

        return $copy;
    }

    /**
     * Runs something that stores files, and removes them again if it fails.
     *
     * @template T
     *
     * @param  callable(list<string>&): T  $work
     * @return T
     */
    public function guard(callable $work): mixed
    {
        $stored = [];
        try {
            return $work($stored);
        } catch (Throwable $e) {
            Storage::disk(MessageMedia::DISK)->delete($stored);

            throw $e;
        }
    }

    /**
     * The small picture the app made (a JPEG as base64), or null if it isn't one.
     */
    private function thumbnail(?string $encoded): ?string
    {
        if (! $encoded || strlen($encoded) > self::MAX_THUMBNAIL * 4 / 3 + 4) {
            return null;
        }
        $bytes = base64_decode($encoded, true);
        $size = $bytes ? @getimagesizefromstring($bytes) : false;

        return $size && $size[2] === IMAGETYPE_JPEG && $size[0] <= 1024 && $size[1] <= 1024 ? $bytes : null;
    }
}
