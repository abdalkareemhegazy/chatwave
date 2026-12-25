<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

/**
 * Gets a copy of the project ready to run: its key, database and real-time settings. Safe
 * to run again after an update: whatever is already there is kept. "composer setup" runs
 * it, after installing the packages and making .env.
 */
class SetUp extends Command
{
    protected $signature = 'chatwave:setup';

    protected $description = 'Get this copy ready to run (safe to repeat after an update)';

    public function handle(): int
    {
        // A new key would sign everyone out, so only when there is none.
        if (blank(config('app.key')) && $this->call('key:generate', ['--force' => true]) !== self::SUCCESS) {
            return self::FAILURE;
        }

        $this->createSqliteFile();

        if ($this->call('migrate', ['--force' => true]) !== self::SUCCESS) {
            return self::FAILURE;
        }

        // Sample people to try it with, whose password is "password": never on a real server.
        if (app()->isLocal() && User::query()->doesntExist()) {
            $this->call('db:seed', ['--force' => true]);
        }

        // Another real-time service, chosen on purpose, stays.
        if (in_array(config('broadcasting.default'), ['log', 'null', null], true)) {
            $this->callSilently(SetUpRealtime::class);
        }

        $this->components->info('Ready. Start everything with "composer dev" (or "composer phone", to open it on your phone too), then open http://localhost:5173');

        return self::SUCCESS;
    }

    private function createSqliteFile(): void
    {
        $connection = config('database.connections.'.config('database.default'));
        $path = $connection['database'] ?? null;

        if ($connection['driver'] === 'sqlite' && $path !== ':memory:' && ! file_exists($path)) {
            touch($path);
        }
    }
}
