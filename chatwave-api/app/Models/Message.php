<?php

namespace App\Models;

use App\Support\SearchText;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Message extends Model
{
    use HasFactory, SoftDeletes;

    /**
     * Relations MessageResource needs; load these wherever messages are returned.
     */
    public const RESOURCE_RELATIONS = ['sender', 'media.transcripts', 'reactions.user', 'replyTo.sender'];

    protected $fillable = [
        'conversation_id',
        'sender_id',
        'type',
        'body',
        'reply_to_id',
        'is_edited',
        'edited_at',
    ];

    protected $casts = [
        'is_edited' => 'boolean',
        'edited_at' => 'datetime',
    ];

    protected static function booted(): void
    {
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
