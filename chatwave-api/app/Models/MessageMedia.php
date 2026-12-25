<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A file attached to a message. Today that means the recording of a voice message, kept
 * on the private disk and served only to the conversation's participants.
 */
class MessageMedia extends Model
{
    use HasFactory;

    /** The disk recordings live on (not the public one). */
    public const DISK = 'local';

    protected $fillable = [
        'message_id',
        'file_path',
        'file_name',
        'file_size',
        'mime_type',
        'duration_ms',
        'waveform',
        'thumbnail_path',
    ];

    protected $casts = [
        'file_size' => 'integer',
        'duration_ms' => 'integer',
        'waveform' => 'array',
    ];

    public function message()
    {
        return $this->belongsTo(Message::class);
    }

    public function transcripts(): HasMany
    {
        return $this->hasMany(VoiceTranscript::class);
    }

    /**
     * The text someone sees under this voice message: their own, or else the sender's.
     * Needs the transcripts loaded.
     */
    public function transcriptFor(User $viewer, int $senderId): ?VoiceTranscript
    {
        return $this->transcripts->firstWhere('user_id', $viewer->getKey())
            ?? $this->transcripts->firstWhere('user_id', $senderId);
    }

    /**
     * Where a participant's app downloads the file (needs their sign-in token).
     */
    public function getUrlAttribute(): string
    {
        return route('media.show', ['media' => $this->getKey()]);
    }
}
