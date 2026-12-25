<?php

use App\Support\SearchText;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Message text prepared for searching: lowercase, and with Arabic letters that people
 * type interchangeably made the same (see App\Support\SearchText).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('messages', function (Blueprint $table) {
            $table->text('search_text')->nullable()->after('body');
        });

        DB::table('messages')->whereNotNull('body')->select(['id', 'body'])->chunkById(500, function ($messages) {
            DB::transaction(function () use ($messages) {
                foreach ($messages as $message) {
                    DB::table('messages')->where('id', $message->id)->update(['search_text' => SearchText::normalize($message->body)]);
                }
            });
        });
    }

    public function down(): void
    {
        Schema::table('messages', function (Blueprint $table) {
            $table->dropColumn('search_text');
        });
    }
};
