<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Voice messages: how long the recording is, and a small picture of its loudness over
 * time (about 48 numbers from 0 to 100) so the player can draw a waveform without
 * downloading the audio first.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('message_media', function (Blueprint $table) {
            $table->unsignedInteger('duration_ms')->nullable()->after('mime_type');
            $table->json('waveform')->nullable()->after('duration_ms');
        });
    }

    public function down(): void
    {
        Schema::table('message_media', function (Blueprint $table) {
            $table->dropColumn(['duration_ms', 'waveform']);
        });
    }
};
