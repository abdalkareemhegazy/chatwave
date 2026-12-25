<?php

namespace App\Services;

use App\Models\Call;
use App\Models\Conversation;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * Calls between two people. The API only introduces the two apps and keeps track of the
 * call; sound and picture go straight from one device to the other.
 */
class CallService
{
    public function __construct(private readonly ConversationService $conversations, private readonly Realtime $realtime) {}

    public function start(Conversation $conversation, User $caller, string $kind, string $device): Call
    {
        $callee = $conversation->participants()->whereKeyNot($caller->id)->firstOrFail();

        // A new call replaces one this person still had open somewhere.
        $this->activeFor($caller)->each(fn (Call $call) => $this->end($call, $caller));

        $busy = $this->activeFor($callee)->isNotEmpty();
        $call = Call::create([
            'conversation_id' => $conversation->id,
            'caller_id' => $caller->id,
            'callee_id' => $callee->id,
            'kind' => $kind,
            'status' => 'ringing',
            'caller_device' => $device,
            'caller_seen_at' => now(),
        ]);

        if ($busy) {
            // They find a missed call in the chat.
            $this->end($call, $caller);
            abort(409, __(':name is in another call.', ['name' => $callee->name]));
        }

        $this->tell($call);

        return $call;
    }

    /** False when it's too late, or another of their devices already answered. */
    public function accept(Call $call, string $device): bool
    {
        // In one statement, so two devices can't both answer.
        $accepted = Call::query()->whereKey($call->id)->where('status', 'ringing')->update([
            'status' => 'ongoing',
            'callee_device' => $device,
            'answered_at' => now(),
            'callee_seen_at' => now(),
            'caller_seen_at' => now(),
        ]) === 1;
        $call->refresh();
        if ($accepted) {
            $this->tell($call);
        }

        return $accepted;
    }

    /** Hanging up, declining, giving up, or nobody answering. Leaves a line in the chat. */
    public function end(Call $call, ?User $by = null): void
    {
        $was = $call->status;
        $ended = Call::query()->whereKey($call->id)->where('status', $was)->where('status', '!=', 'ended')
            ->update(['status' => 'ended', 'ended_at' => now()]) === 1;
        if (! $ended) {
            return;
        }
        $call->refresh()->signals()->delete();

        // Asked by an app that stopped answering a while ago: it ended back then.
        $until = $by ? $call->ended_at : $call->caller_seen_at->min($call->callee_seen_at ?? $call->caller_seen_at);
        $message = $call->conversation->messages()->create([
            'sender_id' => $call->caller_id,
            'type' => 'call',
            'data' => [
                'kind' => $call->kind,
                'outcome' => match (true) {
                    $was === 'ongoing' => 'answered',
                    $by !== null && $by->id === $call->callee_id => 'declined',
                    default => 'missed',
                },
                'seconds' => $call->answered_at ? max(0, (int) $call->answered_at->diffInSeconds($until)) : 0,
            ],
        ]);
        $this->conversations->messageSent($message, $call->caller);
        $this->tell($call);
    }

    /**
     * This person's calls that are really still going on; abandoned ones are ended.
     *
     * @return Collection<int, Call>
     */
    public function activeFor(User $user): Collection
    {
        return Call::query()->active()->involving($user)->latest('id')->get()->reject(fn (Call $call) => $this->endIfStale($call))->values();
    }

    public function endIfStale(Call $call): bool
    {
        if ($call->isStale()) {
            $this->end($call);
        }

        return ! $call->isActive();
    }

    /** Tells both apps to look: something about the call changed. */
    public function tell(Call $call, ?int $only = null): void
    {
        $this->realtime->send($only ? [$only] : [$call->caller_id, $call->callee_id], 'call', ['call_id' => (int) $call->id]);
    }

    /**
     * Servers that help the two devices find each other, in the form browsers want.
     *
     * @return list<array<string, mixed>>
     */
    public function iceServers(User $user): array
    {
        $servers = config('calls.stun') ? [['urls' => config('calls.stun')]] : [];
        if ($urls = config('calls.turn.urls')) {
            $username = config('calls.turn.username');
            $password = config('calls.turn.password');
            if ($secret = config('calls.turn.secret')) {
                $username = now()->addDay()->getTimestamp().':'.$user->id;
                $password = base64_encode(hash_hmac('sha1', $username, $secret, true));
            }
            $servers[] = ['urls' => $urls, 'username' => $username, 'credential' => $password];
        }

        return $servers;
    }
}
