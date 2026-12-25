<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Someone named with @ in a group message. */
class MessageMention extends Model
{
    public $timestamps = false;

    protected $fillable = ['message_id', 'user_id', 'name'];

    protected $casts = ['user_id' => 'integer'];
}
