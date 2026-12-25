<?php

namespace App\Models;

use App\Support\SearchText;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One person's text version of a voice message, worked out on their device.
 */
class VoiceTranscript extends Model
{
    protected $fillable = [
        'message_media_id',
        'user_id',
        'language',
        'text',
        'words',
    ];

    protected $casts = [
        'words' => 'array',
    ];

    protected static function booted(): void
    {
        static::saving(function (self $transcript) {
            $transcript->search_text = SearchText::normalize($transcript->text);
        });
    }

    public function media(): BelongsTo
    {
        return $this->belongsTo(MessageMedia::class, 'message_media_id');
    }
}
