<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TrustedProxyTest extends TestCase
{
    use RefreshDatabase;

    /** Where the link to a photo points, for a request passed on from https://chat.example.com. */
    private function photoAddress(string $proxy): string
    {
        $user = User::factory()->create(['avatar' => 'avatars/'.str_repeat('a', 40).'.png']);

        return $this->actingAs($user)
            ->withServerVariables(['REMOTE_ADDR' => $proxy])
            ->getJson('/api/auth/me', ['X-Forwarded-Proto' => 'https', 'X-Forwarded-Host' => 'chat.example.com', 'X-Forwarded-Port' => '443'])
            ->assertOk()
            ->json('user.avatar');
    }

    public function test_links_use_the_address_people_opened_when_a_trusted_proxy_passes_it_on(): void
    {
        config(['trustedproxy.proxies' => '10.0.0.5, 10.0.0.6']);

        $this->assertStringStartsWith('https://chat.example.com/api/avatars/', $this->photoAddress('10.0.0.6'));
    }

    public function test_nobody_else_can_change_where_links_point(): void
    {
        $own = url('/api/avatars/');

        config(['trustedproxy.proxies' => '10.0.0.5']);
        $this->assertStringStartsWith($own, $this->photoAddress('203.0.113.9'));

        // Without the setting (outside development), nobody is trusted.
        config(['trustedproxy.proxies' => null]);
        $this->assertStringStartsWith($own, $this->photoAddress('127.0.0.1'));
    }
}
