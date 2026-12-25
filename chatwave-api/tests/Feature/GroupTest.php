<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\Group;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class GroupTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $ann;

    private User $bob;

    private Conversation $group;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['name' => 'Zed Admin']);
        $this->ann = User::factory()->create(['name' => 'Ann']);
        $this->bob = User::factory()->create(['name' => 'Ann Bee']);
        $this->group = $this->groupConversation($this->admin, $this->ann);
    }

    private function url(string $path = ''): string
    {
        return "/api/conversations/{$this->group->id}{$path}";
    }

    public function test_creating_a_group(): void
    {
        $id = $this->actingAs($this->admin)->postJson('/api/groups', ['name' => 'Trip', 'user_ids' => [$this->ann->id, $this->bob->id]])
            ->assertCreated()
            ->assertJsonPath('conversation.name', 'Trip')
            ->assertJsonPath('conversation.group.members_count', 3)
            ->assertJsonPath('conversation.group.my_role', 'admin')
            ->assertJsonPath('conversation.last_message.event.type', 'created')
            ->json('conversation.id');

        // Notices don't count as unread.
        $this->actingAs($this->ann)->getJson("/api/conversations/{$id}")->assertJsonPath('conversation.unread_count', 0)->assertJsonPath('conversation.group.my_role', 'member');
        $this->postJson('/api/groups', ['name' => 'Alone', 'user_ids' => []])->assertUnprocessable();

        $this->actingAs($this->bob)->postJson("/api/users/{$this->ann->id}/block")->assertSuccessful();
        $this->actingAs($this->ann->fresh());
        $this->postJson('/api/groups', ['name' => 'No', 'user_ids' => [$this->bob->id]])->assertJsonValidationErrors('user_ids');
        $this->assertSame(2, Group::count());

        Role::member()->update(['permissions' => []]);
        Role::forgetCache();
        $this->actingAs($this->ann->fresh())->postJson('/api/groups', ['name' => 'No', 'user_ids' => [$this->admin->id]])->assertForbidden();
    }

    public function test_only_admins_manage_and_outsiders_find_nothing(): void
    {
        $calls = [
            ['patchJson', '/group', ['name' => 'X']], ['patchJson', '/group/settings', ['only_admins_send' => true]],
            ['postJson', '/members', ['user_ids' => [$this->bob->id]]], ['patchJson', "/members/{$this->admin->id}", ['role' => 'member']],
            ['deleteJson', "/members/{$this->admin->id}", []], ['postJson', '/group/invite', []], ['deleteJson', '/group/invite', []], ['deleteJson', '/group/avatar', []],
        ];
        foreach ($calls as [$method, $path, $data]) {
            $this->actingAs($this->ann)->{$method}($this->url($path), $data)->assertForbidden();
            $this->actingAs($this->bob)->{$method}($this->url($path), $data)->assertNotFound();
        }
        $this->getJson($this->url('/members'))->assertNotFound();

        // Private chats aren't groups.
        $private = $this->privateConversation($this->admin, $this->ann);
        $this->actingAs($this->admin)->postJson("/api/conversations/{$private->id}/members", ['user_ids' => [$this->bob->id]])->assertNotFound();
        $this->getJson("/api/conversations/{$private->id}/members")->assertNotFound();

        // Unless members may edit it.
        $this->patchJson($this->url('/group/settings'), ['only_admins_edit' => false])->assertOk();
        $this->actingAs($this->ann)->patchJson($this->url('/group'), ['name' => 'Ours'])->assertOk()->assertJsonPath('conversation.last_message.event', ['type' => 'renamed', 'people' => [], 'name' => 'Ours']);
        $this->deleteJson($this->url("/members/{$this->admin->id}"))->assertForbidden();
    }

    public function test_new_people_dont_see_what_was_said_before(): void
    {
        $before = $this->message($this->group, $this->ann, 'About Bob');
        $this->actingAs($this->admin)->postJson($this->url('/members'), ['user_ids' => [$this->bob->id, $this->ann->id]])->assertOk()->assertJsonPath('conversation.group.members_count', 3);

        $messages = $this->actingAs($this->bob)->getJson($this->url('/messages'))->assertOk()->json('messages');
        $this->assertCount(1, $messages);
        $this->assertSame(['type' => 'added', 'people' => [['id' => $this->bob->id, 'name' => 'Ann Bee']]], $messages[0]['event']);
        $this->getJson("/api/messages/{$before->id}")->assertNotFound();
        $this->getJson('/api/search?q=about')->assertJsonCount(0, 'messages');

        $this->actingAs($this->admin)->deleteJson($this->url("/members/{$this->bob->id}"))->assertOk();
        $this->actingAs($this->bob)->getJson($this->url())->assertNotFound();
        $this->postJson($this->url('/messages'), ['body' => 'Hi'])->assertNotFound();
    }

    public function test_only_admins_may_be_allowed_to_write(): void
    {
        $this->actingAs($this->admin)->patchJson($this->url('/group/settings'), ['only_admins_send' => true])->assertOk()->assertJsonPath('conversation.can_message', true);
        $message = $this->message($this->group, $this->admin, 'News');

        $this->actingAs($this->ann)->getJson($this->url())->assertJsonPath('conversation.can_message', false);
        $this->postJson($this->url('/messages'), ['body' => 'Hi'])->assertForbidden();
        $this->putJson("/api/messages/{$message->id}/reaction", ['emoji' => '👍'])->assertOk();
    }

    public function test_the_last_admin_leaving_passes_it_on(): void
    {
        $this->actingAs($this->admin)->deleteJson($this->url())->assertOk();
        $this->assertSame('admin', $this->group->fresh()->roleOf($this->ann));
        $this->getJson($this->url())->assertNotFound();

        $this->actingAs($this->ann)->deleteJson($this->url())->assertOk();
        $this->assertModelMissing($this->group);
    }

    public function test_admins_can_be_made_and_unmade(): void
    {
        $this->actingAs($this->admin)->patchJson($this->url("/members/{$this->ann->id}"), ['role' => 'admin'])->assertOk()->assertJsonPath('conversation.last_message.event.type', 'made_admin');
        $this->getJson($this->url('/members'))->assertJsonPath('members.*.user.name', ['Ann', 'Zed Admin']);
        $this->patchJson($this->url("/members/{$this->admin->id}"), ['role' => 'member'])->assertUnprocessable();
        $this->actingAs($this->ann)->patchJson($this->url("/members/{$this->admin->id}"), ['role' => 'member'])->assertOk();
        $this->actingAs($this->admin)->patchJson($this->url('/group'), ['name' => 'X'])->assertForbidden();
    }

    public function test_invite_links(): void
    {
        $token = $this->actingAs($this->admin)->postJson($this->url('/group/invite'))->assertOk()->json('invite');
        $this->getJson($this->url('/members'))->assertJsonPath('invite', $token);
        $this->actingAs($this->ann)->getJson($this->url('/members'))->assertJsonPath('invite', null);

        $this->actingAs($this->bob)->getJson("/api/invites/{$token}")->assertOk()->assertJsonPath('group.name', 'Team')->assertJsonPath('group.is_member', false);
        $this->postJson("/api/invites/{$token}/join")->assertOk()->assertJsonPath('conversation.last_message.event.type', 'joined');
        $this->postJson("/api/invites/{$token}/join")->assertOk()->assertJsonPath('conversation.group.members_count', 3);

        $this->actingAs($this->admin)->postJson($this->url('/group/invite'))->assertOk();
        $this->getJson("/api/invites/{$token}")->assertNotFound();
        $this->deleteJson($this->url('/group/invite'))->assertOk();
        $this->assertNull($this->group->group->fresh()->invite_link);
    }

    public function test_group_photos(): void
    {
        Storage::fake('public');
        // A real 1x1 PNG: drawing one needs the gd extension.
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $url = $this->actingAs($this->admin)->post($this->url('/group/avatar'), ['avatar' => UploadedFile::fake()->createWithContent('a.png', $png)])->assertOk()->json('conversation.avatar');
        $this->get($url)->assertOk();
        $this->deleteJson($this->url('/group/avatar'))->assertOk()->assertJsonPath('conversation.avatar', null);
        $this->get($url)->assertNotFound();
    }

    public function test_mentions(): void
    {
        $this->group->participants()->attach($this->bob->id, ['role' => 'member', 'joined_at' => now()]);

        // "Ann" isn't mentioned: the name goes on.
        $id = $this->actingAs($this->admin)->postJson($this->url('/messages'), ['body' => 'Hi @Ann Bee, and mail zed@Annex.example'])
            ->assertCreated()->assertJsonPath('message.mentions', [['id' => $this->bob->id, 'name' => 'Ann Bee']])->json('message.id');
        $this->actingAs($this->bob)->getJson('/api/conversations')->assertJsonPath('conversations.0.is_mentioned', true);
        $this->actingAs($this->ann)->getJson('/api/conversations')->assertJsonPath('conversations.0.is_mentioned', false);

        $this->actingAs($this->admin)->putJson("/api/messages/{$id}", ['body' => '@Ann look'])->assertJsonPath('message.mentions.*.id', [$this->ann->id]);
        $this->actingAs($this->ann)->postJson($this->url('/read'))->assertOk();
        $this->getJson('/api/conversations')->assertJsonPath('conversations.0.is_mentioned', false);

        Role::member()->update(['permissions' => []]);
        Role::forgetCache();
        $this->actingAs($this->admin->fresh())->postJson($this->url('/messages'), ['body' => '@Ann'])->assertJsonPath('message.mentions', []);
    }

    public function test_ticks_wait_for_everyone(): void
    {
        $this->group->participants()->attach($this->bob->id, ['role' => 'member', 'joined_at' => now()]);
        $this->message($this->group, $this->admin);
        $status = fn () => $this->actingAs($this->admin)->getJson($this->url('/messages'))->json('messages.0.status');

        $this->actingAs($this->ann)->postJson($this->url('/read'));
        $this->assertSame('sent', $status());
        $this->actingAs($this->bob)->getJson('/api/conversations');
        $this->assertSame('delivered', $status());
        $this->actingAs($this->bob)->postJson($this->url('/read'));
        $this->assertSame('seen', $status());
    }
}
