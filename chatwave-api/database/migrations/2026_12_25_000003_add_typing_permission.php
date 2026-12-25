<?php

use App\Support\RolePermissions;
use Illuminate\Database\Migrations\Migration;

/**
 * Seeing "typing…" and "recording…", for every role.
 */
return new class extends Migration
{
    public function up(): void
    {
        RolePermissions::grantToEveryRole(['presence.typing']);
    }

    public function down(): void
    {
        RolePermissions::remove(['presence.typing']);
    }
};
