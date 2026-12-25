<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One of the answers of a poll. */
class PollOption extends Model
{
    public $timestamps = false;

    protected $fillable = ['message_id', 'position', 'text'];

    public function votes()
    {
        return $this->hasMany(PollVote::class)->orderBy('id');
    }
}
