<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Sample accounts were created without a role. They acted as Members but were missing
 * from the role's people and from the role filter.
 */
return new class extends Migration
{
    public function up(): void
    {
        $member = DB::table('roles')->where('key', 'member')->value('id');

        if ($member !== null) {
            DB::table('users')->whereNull('role_id')->update(['role_id' => $member]);
        }
    }

    public function down(): void
    {
        // Everyone keeps their role.
    }
};
