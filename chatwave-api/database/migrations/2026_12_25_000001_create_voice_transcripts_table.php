<?php

use App\Support\RolePermissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What's said in a voice message, as text, with the time each word is spoken.
 *
 * Text is worked out on people's own devices, so each person has their own copy: nobody
 * can put words in the sender's mouth for others. The sender's copy is what everyone in
 * the conversation sees until they convert the message themselves.
 *
 * Also adds the permissions for voice messages and search, given to every role: anyone
 * could already record and convert voice messages.
 */
return new class extends Migration
{
    private const PERMISSIONS = ['messages.search', 'voice.send', 'voice.transcribe'];

    public function up(): void
    {
        Schema::create('voice_transcripts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('message_media_id')->constrained('message_media')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('language', 10);
            $table->text('text');
            // [[word, start ms, end ms], …], for following along and jumping to a word.
            $table->json('words')->nullable();
            // The text prepared for searching (see App\Support\SearchText).
            $table->text('search_text')->nullable();
            $table->timestamps();

            $table->unique(['message_media_id', 'user_id']);
        });

        RolePermissions::grantToEveryRole(self::PERMISSIONS);
    }

    public function down(): void
    {
        RolePermissions::remove(self::PERMISSIONS);
        Schema::dropIfExists('voice_transcripts');
    }
};
