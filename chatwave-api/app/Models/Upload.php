<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Support\Facades\Storage;

/**
 * A file on its way in, a piece at a time. Sending it in a message moves the file and
 * removes the upload; anything left unsent is deleted after a day.
 */
class Upload extends Model
{
    use HasUlids, Prunable;

    protected $fillable = ['user_id', 'name', 'size', 'received'];

    protected $casts = [
        'user_id' => 'integer',
        'size' => 'integer',
        'received' => 'integer',
    ];

    public function path(): string
    {
        return "uploads/{$this->id}";
    }

    public function isComplete(): bool
    {
        return $this->received === $this->size;
    }

    public function prunable(): Builder
    {
        return static::query()->where('created_at', '<', now()->subDay());
    }

    protected static function booted(): void
    {
        static::deleting(fn (self $upload) => Storage::disk(MessageMedia::DISK)->delete($upload->path()));
    }
}
