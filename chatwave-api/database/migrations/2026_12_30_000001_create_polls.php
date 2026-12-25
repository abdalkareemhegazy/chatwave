<?php

use App\Support\RolePermissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A poll is a message of type "poll": the question is its text, and its data says whether
 * people may choose several answers, whether votes are anonymous, and when it was closed.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('poll_options', function (Blueprint $table) {
            $table->id();
            $table->foreignId('message_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('position');
            $table->string('text', 100);
        });

        Schema::create('poll_votes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('poll_option_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('created_at')->nullable();
            $table->unique(['poll_option_id', 'user_id']);
        });

        RolePermissions::grantToEveryRole(['polls.create']);
    }

    public function down(): void
    {
        RolePermissions::remove(['polls.create']);
        Schema::dropIfExists('poll_votes');
        Schema::dropIfExists('poll_options');
    }
};
