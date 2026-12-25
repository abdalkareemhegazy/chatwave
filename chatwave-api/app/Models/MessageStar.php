<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Someone kept a message to find it again. Only they know. */
class MessageStar extends Model
{
    protected $fillable = ['message_id', 'user_id'];

    protected $casts = ['user_id' => 'integer'];

    public function message()
    {
        return $this->belongsTo(Message::class);
    }
}
