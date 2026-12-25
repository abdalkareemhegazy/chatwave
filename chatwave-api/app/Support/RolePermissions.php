<?php

namespace App\Support;

use App\Models\Role;
use Illuminate\Support\Facades\DB;

/**
 * For migrations that introduce permissions: existing roles are given the new ones (so
 * nobody loses something they could do, and new features reach everyone until an admin
 * decides otherwise), and they're taken away again when the migration is rolled back.
 */
final class RolePermissions
{
    /**
     * @param  list<string>  $permissions
     */
    public static function grantToEveryRole(array $permissions): void
    {
        self::change(fn (array $current) => array_unique([...$current, ...$permissions]));
    }

    /**
     * @param  list<string>  $permissions
     */
    public static function remove(array $permissions): void
    {
        self::change(fn (array $current) => array_diff($current, $permissions));
    }

    private static function change(callable $change): void
    {
        foreach (DB::table('roles')->get(['id', 'permissions']) as $role) {
            DB::table('roles')->where('id', $role->id)->update([
                'permissions' => json_encode(array_values($change(json_decode($role->permissions, true) ?: []))),
            ]);
        }

        Role::forgetCache();
    }
}
