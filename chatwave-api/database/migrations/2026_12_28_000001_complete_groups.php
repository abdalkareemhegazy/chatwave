<?php

use App\Support\RolePermissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Group settings, notices in the chat ("Maya added Sam") and @mentions. The groups table
 * itself has been there from the start.
 */
return new class extends Migration
{
    private const PERMISSIONS = ['groups.create', 'groups.invite', 'messages.mention'];

    public function up(): void
    {
        Schema::table('groups', function (Blueprint $table) {
            $table->boolean('only_admins_send')->default(false);
            $table->boolean('only_admins_edit')->default(true);
        });

        Schema::table('messages', function (Blueprint $table) {
            // What a "system" message says: the event and who it's about. The app puts it
            // into words, in each reader's language.
            $table->json('data')->nullable()->after('body');
        });

        Schema::create('message_mentions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('message_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // As written in the message, so it's still recognized after a change of name.
            $table->string('name');
            $table->unique(['message_id', 'user_id']);
            $table->index(['user_id', 'message_id']);
        });

        RolePermissions::grantToEveryRole(self::PERMISSIONS);
    }

    public function down(): void
    {
        RolePermissions::remove(self::PERMISSIONS);
        Schema::dropIfExists('message_mentions');
        Schema::table('messages', fn (Blueprint $table) => $table->dropColumn('data'));
        Schema::table('groups', fn (Blueprint $table) => $table->dropColumn(['only_admins_send', 'only_admins_edit']));
    }
};
