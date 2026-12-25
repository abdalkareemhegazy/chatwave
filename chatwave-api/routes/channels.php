<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

// Everyone has one private channel, carrying "something changed" signals (App\Events\Signal).
Broadcast::channel('user.{id}', fn (User $user, int $id) => (int) $user->id === $id);
