<?php

use App\Support\RolePermissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('conversations', function (Blueprint $table) {
            // How long new messages stay, in seconds; null for always.
            $table->unsignedInteger('disappear_after')->nullable()->after('type');
        });
        Schema::table('messages', function (Blueprint $table) {
            $table->timestamp('expires_at')->nullable()->index();
        });

        RolePermissions::grantToEveryRole(['chats.disappear']);
    }

    public function down(): void
    {
        RolePermissions::remove(['chats.disappear']);
        Schema::table('messages', function (Blueprint $table) {
            $table->dropIndex(['expires_at']);
            $table->dropColumn('expires_at');
        });
        Schema::table('conversations', fn (Blueprint $table) => $table->dropColumn('disappear_after'));
    }
};
