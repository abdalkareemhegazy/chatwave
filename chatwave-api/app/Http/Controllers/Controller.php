<?php

namespace App\Http\Controllers;

use App\Enums\Permission;
use Illuminate\Http\Request;

abstract class Controller
{
    /** Turns away people whose role lacks a permission, saying what it doesn't allow. */
    protected function requirePermission(Request $request, Permission $permission, string $denied): void
    {
        abort_unless($request->user()->hasPermission($permission), 403, $denied);
    }
}
