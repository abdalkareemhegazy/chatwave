<?php

namespace App\Models;

use App\Support\SearchText;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Message extends Model
{
    use HasFactory, SoftDeletes;

    /**
     * Relations MessageResource needs; load these wherever messages are returned.
     */
    public const RESOURCE_RELATIONS = ['sender', 'media.transcripts', 'reactions.user', 'replyTo.sender', 'stars', 'mentions', 'pollOptions.votes.user'];

    protected $fillable = [
        'conversation_id',
        'sender_id',
        'type',
        'body',
        'reply_to_id',
        'data',
        'is_edited',
        'is_forwarded',
        'edited_at',
        'pinned_at',
        'pinned_by',
    ];

    protected $casts = [
        'is_edited' => 'boolean',
        'data' => 'array',
        'is_forwarded' => 'boolean',
        'edited_at' => 'datetime',
        'pinned_at' => 'datetime',
        'expires_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        // A disappearing message whose time is up is gone everywhere, right away.
        static::addGlobalScope('expired', fn (Builder $query) => $query
            ->where(fn (Builder $query) => $query->whereNull('messages.expires_at')->orWhere('messages.expires_at', '>', now())));

        static::creating(function (self $message) {
            $seconds = $message->type === 'system' ? null : Conversation::query()->whereKey($message->conversation_id)->value('disappear_after');
            $message->expires_at = $seconds ? now()->addSeconds((int) $seconds) : null;
        });

        static::saving(function (self $message) {
            if ($message->isDirty('body')) {
                $message->search_text = $message->searchText();
            }
        });
    }

    /**
     * What search looks at: the text, and the names of files.
     */
    public function searchText(): ?string
    {
        $names = $this->exists && $this->type === 'file' ? $this->media()->where('kind', 'file')->pluck('file_name') : collect();

        return SearchText::normalize(collect([$this->body, ...$names])->filter()->implode(' ')) ?: null;
    }

    public function conversation()
    {
        return $this->belongsTo(Conversation::class);
    }

    public function sender()
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    public function replyTo()
    {
        return $this->belongsTo(Message::class, 'reply_to_id');
    }

    public function replies()
    {
        return $this->hasMany(Message::class, 'reply_to_id');
    }

    public function stars()
    {
        return $this->hasMany(MessageStar::class);
    }

    /** The answers, when this is a poll. */
    public function pollOptions()
    {
        return $this->hasMany(PollOption::class)->orderBy('position');
    }

    public function mentions()
    {
        return $this->hasMany(MessageMention::class);
    }

    /**
     * Leaves out what this person deleted for themselves: single messages, and everything
     * up to where they cleared the chat.
     */
    public function scopeVisibleTo(Builder $query, User $user): void
    {
        $query
            ->whereNotExists(fn ($hidden) => $hidden->from('message_hides')
                ->whereColumn('message_hides.message_id', 'messages.id')
                ->where('message_hides.user_id', $user->id))
            ->whereNotExists(fn ($cleared) => $cleared->from('conversation_participants as viewer')
                ->whereColumn('viewer.conversation_id', 'messages.conversation_id')
                ->where('viewer.user_id', $user->id)
                ->whereColumn('messages.id', '<=', 'viewer.cleared_message_id'));
    }

    public function media()
    {
        return $this->hasMany(MessageMedia::class);
    }

    /**
     * Oldest first, so the emoji under a message keep their order as people add to them.
     */
    public function reactions()
    {
        return $this->hasMany(MessageReaction::class)->orderBy('id');
    }
}
