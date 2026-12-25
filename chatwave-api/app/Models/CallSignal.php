<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Something one app tells the other to connect a call. */
class CallSignal extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['call_id', 'user_id', 'type', 'data'];

    protected $casts = ['data' => 'array', 'user_id' => 'integer'];
}
