<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Str;

/**
 * Turns on real-time updates by writing the Reverb settings to .env, with keys of its own.
 * Safe to run again: settings that are already there are kept.
 */
class SetUpRealtime extends Command
{
    protected $signature = 'chatwave:setup-realtime';

    protected $description = 'Turn on real-time updates (writes the Reverb settings to .env)';

    public function handle(): int
    {
        $path = app()->environmentFilePath();

        if (! is_file($path)) {
            $this->error('There is no .env file yet. Copy .env.example to .env first.');

            return self::FAILURE;
        }

        $env = (string) file_get_contents($path);

        foreach ([
            'REVERB_APP_ID' => (string) random_int(100_000, 999_999),
            'REVERB_APP_KEY' => Str::lower(Str::random(20)),
            'REVERB_APP_SECRET' => Str::lower(Str::random(32)),
            'REVERB_HOST' => '127.0.0.1',
            'REVERB_PORT' => '8080',
            'REVERB_SCHEME' => 'http',
        ] as $name => $value) {
            if (! preg_match("/^{$name}=\S+/m", $env)) {
                $env = self::set($env, $name, $value);
            }
        }

        file_put_contents($path, self::set($env, 'BROADCAST_CONNECTION', 'reverb'));

        $this->info('Real-time updates are set up. Restart "php artisan serve", and keep this running next to it:');
        $this->line('  php artisan reverb:start');

        return self::SUCCESS;
    }

    private static function set(string $env, string $name, string $value): string
    {
        $line = "{$name}={$value}";

        return preg_match("/^{$name}=.*$/m", $env)
            ? preg_replace("/^{$name}=[^\r\n]*/m", $line, $env)
            : rtrim($env).PHP_EOL.$line.PHP_EOL;
    }
}
