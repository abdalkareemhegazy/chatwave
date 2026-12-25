<?php

use App\Support\RolePermissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const PERMISSIONS = ['calls.voice', 'calls.video', 'calls.screen'];

    public function up(): void
    {
        Schema::create('calls', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('caller_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('callee_id')->constrained('users')->cascadeOnDelete();
            $table->string('kind', 10); // voice, video
            $table->string('status', 10)->default('ringing'); // ringing, ongoing, ended
            // The tab each person is in the call with, and when it was last heard from.
            $table->string('caller_device', 40);
            $table->string('callee_device', 40)->nullable();
            $table->timestamp('caller_seen_at')->nullable();
            $table->timestamp('callee_seen_at')->nullable();
            $table->timestamp('answered_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
            $table->index(['caller_id', 'status']);
            $table->index(['callee_id', 'status']);
        });

        // What the two apps tell each other to connect. Deleted when the call ends.
        Schema::create('call_signals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('call_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20);
            $table->longText('data');
            $table->timestamp('created_at')->nullable();
        });

        RolePermissions::grantToEveryRole(self::PERMISSIONS);
    }

    public function down(): void
    {
        RolePermissions::remove(self::PERMISSIONS);
        Schema::dropIfExists('call_signals');
        Schema::dropIfExists('calls');
    }
};
