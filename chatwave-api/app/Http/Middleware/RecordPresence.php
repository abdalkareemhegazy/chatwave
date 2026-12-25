<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Services\Realtime;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Keeps "online" and "last seen" current for signed-in users.
 *
 * The client polls every few seconds, so this writes at most once a minute per user to
 * keep database writes (and SQLite lock contention) low. It runs before the controller,
 * so signing out can still mark the user offline.
 *
 * The app keeps checking for messages while it's in a background tab (so they still get
 * delivered) and marks those requests with "X-Background: 1": they don't count as being
 * online.
 */
class RecordPresence
{
    public const INTERVAL_SECONDS = 60;

    public function __construct(private readonly Realtime $realtime) {}

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user instanceof User && $request->header('X-Background') !== '1' && $this->isStale($user)) {
            $cameOnline = ! $user->isOnline();

            User::withoutTimestamps(fn () => $user->forceFill([
                'is_online' => true,
                'last_seen_at' => now(),
            ])->saveQuietly());

            if ($cameOnline) {
                $this->realtime->presenceChanged($user);
            }
        }

        return $next($request);
    }

    private function isStale(User $user): bool
    {
        return ! $user->is_online
            || $user->last_seen_at === null
            || $user->last_seen_at->lt(now()->subSeconds(self::INTERVAL_SECONDS));
    }
}
