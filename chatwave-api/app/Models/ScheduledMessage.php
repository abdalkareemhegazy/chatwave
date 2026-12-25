<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Written now, sent later. Only its author knows about it until then. */
class ScheduledMessage extends Model
{
    protected $fillable = ['conversation_id', 'user_id', 'body', 'send_at', 'failed_at'];

    protected $casts = ['conversation_id' => 'integer', 'user_id' => 'integer', 'send_at' => 'datetime', 'failed_at' => 'datetime'];

    public function conversation()
    {
        return $this->belongsTo(Conversation::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
