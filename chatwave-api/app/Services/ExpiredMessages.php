<?php

namespace App\Services;

use App\Models\Message;
use App\Models\MessageMedia;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

/**
 * Disappearing messages can't be seen from the moment their time is up (see Message). This
 * then removes them for good, files included.
 */
class ExpiredMessages
{
    private const EVERY_MINUTES = 10;

    /** For busy places: does something only once in a while. */
    public function purgeNowAndThen(): void
    {
        if (Cache::add('chatwave.expired.purged', true, now()->addMinutes(self::EVERY_MINUTES))) {
            $this->purge();
        }
    }

    public function purge(): void
    {
        do {
            $ids = Message::query()->withoutGlobalScope('expired')->withTrashed()->where('expires_at', '<=', now())->limit(500)->pluck('id');
            $files = MessageMedia::query()->whereIn('message_id', $ids)->get()->flatMap(fn (MessageMedia $media) => $media->paths());
            // Reactions, votes, stars and so on go with them.
            Message::query()->withoutGlobalScope('expired')->withTrashed()->whereKey($ids)->forceDelete();
            Storage::disk(MessageMedia::DISK)->delete($files->all());
        } while ($ids->count() === 500);
    }
}
