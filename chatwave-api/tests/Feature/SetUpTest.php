<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class SetUpTest extends TestCase
{
    use RefreshDatabase;

    private string $folder;

    protected function setUp(): void
    {
        parent::setUp();

        // Its own .env, so the project's isn't touched.
        $this->folder = storage_path('framework/testing/setup-'.getmypid());
        File::ensureDirectoryExists($this->folder);
        File::copy(base_path('.env.example'), $this->folder.'/.env');
        $this->app->useEnvironmentPath($this->folder);
        config(['broadcasting.default' => 'log']);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->folder);

        parent::tearDown();
    }

    private function env(string $name): string
    {
        preg_match("/^{$name}=([^\r\n]*)/m", File::get($this->folder.'/.env'), $match);

        return $match[1] ?? '';
    }

    public function test_a_new_copy_gets_a_key_sample_people_and_real_time_updates(): void
    {
        $this->app->detectEnvironment(fn () => 'local');
        config(['app.key' => '']);

        $this->artisan('chatwave:setup')->assertSuccessful()->expectsOutputToContain('"composer dev" (or "composer phone"');

        $this->assertStringStartsWith('base64:', $this->env('APP_KEY'));
        $this->assertSame('reverb', $this->env('BROADCAST_CONNECTION'));
        $this->assertNotSame('', $this->env('REVERB_APP_KEY'));
        $this->assertTrue(User::firstWhere('email', 'test@example.com')->isAdmin());
    }

    public function test_running_it_again_keeps_what_is_there(): void
    {
        $this->app->detectEnvironment(fn () => 'local');
        config(['app.key' => '']);
        $this->artisan('chatwave:setup');
        $before = File::get($this->folder.'/.env');
        User::firstWhere('email', 'sam@example.com')->forceDelete();
        config(['broadcasting.default' => 'reverb']);

        $this->artisan('chatwave:setup')->assertSuccessful();

        $this->assertSame($before, File::get($this->folder.'/.env'));
        $this->assertNull(User::firstWhere('email', 'sam@example.com'));
    }

    public function test_a_real_server_gets_no_sample_accounts_and_keeps_its_own_real_time_service(): void
    {
        $this->app->detectEnvironment(fn () => 'production');
        config(['broadcasting.default' => 'pusher']);

        $this->artisan('chatwave:setup')->assertSuccessful();

        $this->assertSame(0, User::count());
        $this->assertSame('log', $this->env('BROADCAST_CONNECTION'));
    }
}
