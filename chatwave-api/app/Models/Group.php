<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Group extends Model
{
    use HasFactory;

    protected $fillable = [
        'conversation_id',
        'name',
        'description',
        'avatar',
        'invite_link',
        'only_admins_send',
        'only_admins_edit',
    ];

    protected $casts = [
        'only_admins_send' => 'boolean',
        'only_admins_edit' => 'boolean',
    ];

    public function avatarUrl(): ?string
    {
        return $this->avatar ? route('avatars.show', ['file' => basename($this->avatar)]) : null;
    }

    public function conversation()
    {
        return $this->belongsTo(Conversation::class);
    }

    public function participants()
    {
        return $this->conversation->participants();
    }
}
