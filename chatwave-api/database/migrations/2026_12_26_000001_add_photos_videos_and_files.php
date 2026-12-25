<?php

use App\Support\RolePermissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Photos, videos and files in messages.
 *
 * Files arrive in pieces ("uploads"), so their size isn't tied to PHP's upload limits (2 MB
 * by default). Everyone could already be sent anything a chat allows, so every role gets
 * the new permissions.
 */
return new class extends Migration
{
    private const PERMISSIONS = ['media.send', 'files.send'];

    public function up(): void
    {
        // Was a fixed list without "video".
        Schema::table('messages', function (Blueprint $table) {
            $table->string('type', 20)->default('text')->change();
        });

        Schema::table('message_media', function (Blueprint $table) {
            // voice, image, video or file
            $table->string('kind', 20)->default('file')->after('message_id');
            $table->unsignedInteger('width')->nullable()->after('mime_type');
            $table->unsignedInteger('height')->nullable()->after('width');
        });
        DB::table('message_media')->where('mime_type', 'like', 'audio/%')->update(['kind' => 'voice']);

        Schema::create('uploads', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->unsignedBigInteger('size');
            $table->unsignedBigInteger('received')->default(0);
            $table->timestamps();
            $table->index('created_at');
        });

        RolePermissions::grantToEveryRole(self::PERMISSIONS);
    }

    public function down(): void
    {
        RolePermissions::remove(self::PERMISSIONS);
        Schema::dropIfExists('uploads');
        Schema::table('message_media', function (Blueprint $table) {
            $table->dropColumn(['kind', 'width', 'height']);
        });
        // messages.type stays a plain string: it may hold "video" by now.
    }
};
