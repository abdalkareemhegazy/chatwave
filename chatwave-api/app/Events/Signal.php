<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/**
 * "Something changed": tells people's open apps to fetch it now instead of at their next
 * check. It carries ids only, never message text, so what each person gets to see is
 * always decided by the API. Send these with App\Services\Realtime.
 */
class Signal implements ShouldBroadcastNow
{
    /**
     * @param  list<int>  $userIds
     * @param  array<string, mixed>  $data
     */
    public function __construct(
        public readonly array $userIds,
        public readonly string $type,
        public readonly array $data = [],
    ) {}

    /**
     * @return list<Channel>
     */
    public function broadcastOn(): array
    {
        return array_map(fn (int $id) => new PrivateChannel("user.{$id}"), $this->userIds);
    }

    public function broadcastAs(): string
    {
        return $this->type;
    }

    public function broadcastWith(): array
    {
        return $this->data;
    }
}
