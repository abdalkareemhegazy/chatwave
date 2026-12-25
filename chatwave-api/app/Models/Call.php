<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** A voice or video call between the two people in a private chat. */
class Call extends Model
{
    /** How long it rings before it counts as missed. */
    public const RING_SECONDS = 50;

    /** Without a word from either app for this long, the call is over. */
    public const SILENT_SECONDS = 45;

    protected $fillable = [
        'conversation_id', 'caller_id', 'callee_id', 'kind', 'status', 'caller_device', 'callee_device',
        'caller_seen_at', 'callee_seen_at', 'answered_at', 'ended_at',
    ];

    protected $casts = [
        'conversation_id' => 'integer',
        'caller_id' => 'integer',
        'callee_id' => 'integer',
        'caller_seen_at' => 'datetime',
        'callee_seen_at' => 'datetime',
        'answered_at' => 'datetime',
        'ended_at' => 'datetime',
    ];

    public function conversation()
    {
        return $this->belongsTo(Conversation::class);
    }

    public function caller()
    {
        return $this->belongsTo(User::class, 'caller_id');
    }

    public function callee()
    {
        return $this->belongsTo(User::class, 'callee_id');
    }

    public function signals()
    {
        return $this->hasMany(CallSignal::class);
    }

    public function scopeActive(Builder $query): void
    {
        $query->whereIn('status', ['ringing', 'ongoing']);
    }

    public function scopeInvolving(Builder $query, User $user): void
    {
        $query->where(fn ($query) => $query->where('caller_id', $user->id)->orWhere('callee_id', $user->id));
    }

    public function isActive(): bool
    {
        return $this->status !== 'ended';
    }

    public function involves(User $user): bool
    {
        return in_array($user->id, [$this->caller_id, $this->callee_id], true);
    }

    /** "caller" or "callee". */
    public function sideOf(User $user): string
    {
        return $user->id === $this->caller_id ? 'caller' : 'callee';
    }

    /** Nobody answered in time, or an app is gone (closed, or lost its connection). */
    public function isStale(): bool
    {
        return match ($this->status) {
            'ringing' => $this->created_at->lt(now()->subSeconds(self::RING_SECONDS)) || $this->caller_seen_at->lt(now()->subSeconds(self::SILENT_SECONDS)),
            'ongoing' => $this->caller_seen_at->min($this->callee_seen_at)->lt(now()->subSeconds(self::SILENT_SECONDS)),
            default => false,
        };
    }
}
