<?php

namespace App\Services;

use App\Events\Signal;
use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\Message;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Throwable;

/**
 * Tells open apps about changes the moment they happen, through Laravel Reverb.
 *
 * It's an extra, never a requirement: apps keep checking for changes on their own (less
 * often while connected), so when Reverb isn't set up or isn't running, sending a message
 * still works. After a failure Reverb is left alone for a little while, so requests don't
 * each wait for a server that's down.
 */
class Realtime
{
    private const DOWN = 'chatwave.realtime.down';

    private const DOWN_SECONDS = 20;

    /** Reverb accepts at most 100 channels at once. */
    private const CHANNELS = 90;

    /** A message was sent, edited, deleted, reacted to or pinned. */
    public function messageChanged(Message $message, User $by, string $change): void
    {
        $this->send($this->participantIds($message->conversation_id), 'message', [
            'conversation_id' => (int) $message->conversation_id,
            'message_id' => (int) $message->id,
            'user_id' => (int) $by->id,
            'change' => $change,
        ]);
    }

    /** Ticks: someone's app received messages, or they read them. */
    public function receiptsChanged(int $conversationId, User $by): void
    {
        $this->send($this->participantIds($conversationId, except: $by->id), 'receipts', ['conversation_id' => $conversationId]);
    }

    /**
     * The conversation itself, or someone's own settings for it, changed.
     *
     * @param  list<int>|null  $userIds  everyone in it, unless given
     */
    public function conversationChanged(int $conversationId, ?array $userIds = null): void
    {
        $this->send($userIds ?? $this->participantIds($conversationId), 'conversation', ['conversation_id' => $conversationId]);
    }

    /** Someone came online or left: the people they chat with in private see it. */
    public function presenceChanged(User $user): void
    {
        if (! $user->sharesOnlineStatus()) {
            return;
        }

        $private = Conversation::query()->where('type', 'private')->select('id')
            ->whereIn('id', ConversationParticipant::query()->select('conversation_id')->where('user_id', $user->id));

        $this->send(ConversationParticipant::query()
            ->whereIn('conversation_id', $private)
            ->where('user_id', '!=', $user->id)
            ->distinct()->pluck('user_id')->map(intval(...))
            ->reject(fn (int $id) => $user->hasBlocked($id))
            ->values()->all(), 'presence', ['user_id' => (int) $user->id]);
    }

    /**
     * @param  list<int>  $userIds
     * @param  array<string, mixed>  $data
     */
    public function send(array $userIds, string $type, array $data = []): void
    {
        if ($userIds === [] || ! self::isConfigured() || Cache::get(self::DOWN)) {
            return;
        }

        try {
            foreach (array_chunk($userIds, self::CHANNELS) as $ids) {
                event(new Signal($ids, $type, $data));
            }
        } catch (Throwable $e) {
            Cache::put(self::DOWN, true, self::DOWN_SECONDS);
            logger()->warning('Real-time updates are off for a moment: Reverb could not be reached. Is `php artisan reverb:start` running?', ['error' => $e->getMessage()]);
        }
    }

    /** Whether Reverb is set up (not whether it's running). */
    public static function isConfigured(): bool
    {
        // Tests replace the event and have no server.
        return app()->runningUnitTests()
            || (config('broadcasting.default') === 'reverb' && filled(config('broadcasting.connections.reverb.key')));
    }

    /**
     * @return list<int>
     */
    private function participantIds(int $conversationId, ?int $except = null): array
    {
        return ConversationParticipant::query()
            ->where('conversation_id', $conversationId)
            ->when($except, fn ($query) => $query->where('user_id', '!=', $except))
            ->pluck('user_id')->map(intval(...))->all();
    }
}
