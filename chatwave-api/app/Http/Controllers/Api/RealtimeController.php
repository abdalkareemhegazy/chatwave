<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\User;
use App\Services\Realtime;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class RealtimeController extends Controller
{
    /**
     * How the app connects to Reverb. Nothing here is secret: joining a channel needs the
     * person's sign-in token (see routes/channels.php).
     */
    public function show(): JsonResponse
    {
        if (config('broadcasting.default') !== 'reverb' || ! Realtime::isConfigured()) {
            return response()->json(['enabled' => false]);
        }

        return response()->json([
            'enabled' => true,
            'key' => config('broadcasting.connections.reverb.key'),
            // Without a host of its own, the app uses the address it reaches the API at.
            'host' => config('reverb.client.host'),
            'port' => (int) config('reverb.client.port'),
            'secure' => config('reverb.client.scheme') === 'https',
        ]);
    }

    /**
     * "Typing…" and "Recording…". Only reaches people whose role lets them see it, and
     * only from people who show when they're online.
     */
    public function activity(Request $request, Conversation $conversation, Realtime $realtime): Response
    {
        $activity = $request->validate([
            'activity' => ['required', Rule::in(['typing', 'recording', 'idle'])],
        ])['activity'];
        $user = $request->user();

        if ($user->sharesOnlineStatus()) {
            $watching = $conversation->participants()->whereKeyNot($user->id)->get()
                ->filter(fn (User $person) => $person->hasPermission(Permission::SeeTyping))
                ->map(fn (User $person) => (int) $person->id)
                ->values()->all();

            $realtime->send($watching, 'activity', [
                'conversation_id' => (int) $conversation->id,
                'user_id' => (int) $user->id,
                'name' => $user->name,
                'activity' => $activity,
            ]);
        }

        return response()->noContent();
    }

    /**
     * The app is closing: show as offline straight away. Another open tab puts the person
     * back online with its next request.
     */
    public function leave(Request $request, Realtime $realtime): Response
    {
        $user = $request->user();

        if ($user->is_online) {
            User::withoutTimestamps(fn () => $user->forceFill(['is_online' => false, 'last_seen_at' => now()])->saveQuietly());
            $realtime->presenceChanged($user);
        }

        return response()->noContent();
    }
}
