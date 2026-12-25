<?php

use App\Support\RolePermissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Forwarding, starring and pinning messages, deleting them just for yourself, and each
 * person's own arrangement of their chats: pinned, archived, cleared.
 */
return new class extends Migration
{
    private const PERMISSIONS = ['messages.forward', 'messages.star', 'messages.pin', 'chats.organize'];

    public function up(): void
    {
        Schema::table('messages', function (Blueprint $table) {
            $table->boolean('is_forwarded')->default(false)->after('is_edited');
            $table->timestamp('pinned_at')->nullable()->after('edited_at');
            $table->unsignedBigInteger('pinned_by')->nullable()->after('pinned_at');
            $table->index(['conversation_id', 'pinned_at']);
        });

        Schema::create('message_stars', function (Blueprint $table) {
            $table->id();
            $table->foreignId('message_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'message_id']);
        });

        // Messages someone deleted for themselves.
        Schema::create('message_hides', function (Blueprint $table) {
            $table->id();
            $table->foreignId('message_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unique(['user_id', 'message_id']);
        });

        Schema::table('conversation_participants', function (Blueprint $table) {
            $table->timestamp('pinned_at')->nullable()->after('muted_until');
            $table->timestamp('archived_at')->nullable()->after('pinned_at');
            // Messages up to this one were cleared.
            $table->unsignedBigInteger('cleared_message_id')->nullable()->after('archived_at');
            // The chat was deleted from their list; the next message brings it back.
            $table->timestamp('hidden_at')->nullable()->after('cleared_message_id');
        });

        RolePermissions::grantToEveryRole(self::PERMISSIONS);
    }

    public function down(): void
    {
        RolePermissions::remove(self::PERMISSIONS);
        Schema::table('conversation_participants', function (Blueprint $table) {
            $table->dropColumn(['pinned_at', 'archived_at', 'cleared_message_id', 'hidden_at']);
        });
        Schema::dropIfExists('message_hides');
        Schema::dropIfExists('message_stars');
        Schema::table('messages', function (Blueprint $table) {
            $table->dropIndex(['conversation_id', 'pinned_at']);
            $table->dropColumn(['is_forwarded', 'pinned_at', 'pinned_by']);
        });
    }
};
