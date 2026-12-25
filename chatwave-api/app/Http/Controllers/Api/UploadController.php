<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Models\MessageMedia;
use App\Models\Upload;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Receives files in pieces: start an upload, send its bytes in order, then send a message
 * that names it. Each piece is a plain request body, which PHP's upload_max_filesize
 * doesn't apply to, and a dropped connection only costs the piece it was sending.
 */
class UploadController extends Controller
{
    /** Largest file (100 MB). */
    public const MAX_BYTES = 100 * 1024 * 1024;

    /** Largest piece (4 MB; PHP takes requests up to 8 MB unless told otherwise). */
    public const MAX_PIECE = 4 * 1024 * 1024;

    /** Files someone may have on the way at once. */
    private const MAX_OPEN = 40;

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless(
            $user->hasPermission(Permission::SendMedia) || $user->hasPermission(Permission::SendFiles),
            403,
            __("Your role doesn't allow sending files."),
        );

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'size' => ['required', 'integer', 'min:1', 'max:'.self::MAX_BYTES],
        ], [
            'size.min' => __('That file is empty.'),
            'size.max' => __('Files can be up to 100 MB.'),
        ]);

        // Housekeeping here too: not everyone runs the scheduler.
        Upload::where('user_id', $user->id)->where('created_at', '<', now()->subDay())->get()->each->delete();
        abort_if(Upload::where('user_id', $user->id)->count() >= self::MAX_OPEN, 429, __('Too many files at once. Wait for some to finish.'));

        $upload = Upload::create(['user_id' => $user->id, 'received' => 0, ...$validated]);

        return response()->json(['upload' => $this->describe($upload)], 201);
    }

    /**
     * The next piece. "offset" says where it belongs, so a repeated or missing piece is
     * noticed: the answer always says how much has arrived, and the app goes on from there.
     */
    public function append(Request $request, string $upload): JsonResponse
    {
        $offset = (int) $request->validate(['offset' => ['required', 'integer', 'min:0']])['offset'];
        $length = (int) $request->header('Content-Length');
        abort_if($length > self::MAX_PIECE, 413, __('That piece is too large.'));

        $upload = DB::transaction(function () use ($request, $upload, $offset) {
            $upload = Upload::where('user_id', $request->user()->id)->lockForUpdate()->findOrFail($upload);
            if ($upload->received !== $offset) {
                return $upload;
            }

            $piece = $request->getContent();
            abort_if(strlen($piece) > min(self::MAX_PIECE, $upload->size - $upload->received), 422, __("That file doesn't match its size."));

            $this->write($upload, $offset, $piece);
            $upload->update(['received' => $offset + strlen($piece)]);

            return $upload;
        });

        return response()->json(['upload' => $this->describe($upload)]);
    }

    public function destroy(Request $request, string $upload): Response
    {
        Upload::where('user_id', $request->user()->id)->find($upload)?->delete();

        return response()->noContent();
    }

    private function write(Upload $upload, int $offset, string $piece): void
    {
        $disk = Storage::disk(MessageMedia::DISK);
        if ($offset === 0) {
            abort_unless($disk->put($upload->path(), ''), 500, __('The file could not be saved.'));
        }

        // Written at its place rather than appended: a piece whose record failed to save is
        // simply overwritten when it comes again.
        $file = fopen($disk->path($upload->path()), 'r+b');
        abort_unless($file !== false, 500, __('The file could not be saved.'));
        try {
            fseek($file, $offset);
            abort_unless(fwrite($file, $piece) === strlen($piece), 500, __('The file could not be saved.'));
        } finally {
            fclose($file);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function describe(Upload $upload): array
    {
        return ['id' => $upload->id, 'size' => $upload->size, 'received' => $upload->received, 'piece_size' => self::MAX_PIECE];
    }
}
