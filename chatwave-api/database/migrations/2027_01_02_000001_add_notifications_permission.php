<?php

use App\Support\RolePermissions;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        RolePermissions::grantToEveryRole(['notifications.desktop']);
    }

    public function down(): void
    {
        RolePermissions::remove(['notifications.desktop']);
    }
};
