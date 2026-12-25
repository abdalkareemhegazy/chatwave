<?php

use App\Support\RolePermissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('scheduled_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('body');
            $table->timestamp('send_at')->index();
            // It couldn't be sent (a block, only admins may write now, and so on).
            $table->timestamp('failed_at')->nullable();
            $table->timestamps();
            $table->index(['conversation_id', 'user_id']);
        });

        RolePermissions::grantToEveryRole(['messages.schedule']);
    }

    public function down(): void
    {
        RolePermissions::remove(['messages.schedule']);
        Schema::dropIfExists('scheduled_messages');
    }
};
