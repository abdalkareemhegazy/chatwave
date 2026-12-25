<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PollTest extends TestCase
{
    use RefreshDatabase;

    private User $me;

    private User $ann;

    private User $bob;

    private Conversation $group;

    protected function setUp(): void
    {
        parent::setUp();
        [$this->me, $this->ann, $this->bob] = User::factory()->count(3)->create()->all();
        $this->group = $this->groupConversation($this->me, $this->ann, $this->bob);
    }

    private function poll(array $data = []): array
    {
        return $this->actingAs($this->me)->postJson("/api/conversations/{$this->group->id}/polls", ['question' => 'Where to eat?', 'options' => ['Pizza', 'Sushi', 'Falafel'], ...$data])
            ->assertCreated()->assertJsonPath('message.type', 'poll')->json('message');
    }

    public function test_voting_and_changing_your_mind(): void
    {
        $poll = $this->poll();
        [$pizza, $sushi] = array_column($poll['poll']['options'], 'id');
        $vote = fn (User $user, array $ids) => $this->actingAs($user)->putJson("/api/messages/{$poll['id']}/vote", ['option_ids' => $ids]);

        $vote($this->ann, [$pizza])->assertOk()->assertJsonPath('message.poll.options.0.is_mine', true);
        $vote($this->ann, [$sushi])->assertJsonPath('message.poll.options.*.votes', [0, 1, 0]);
        $vote($this->bob, [$sushi])->assertJsonPath('message.poll.voters', 2)->assertJsonPath('message.poll.options.1.people.0.id', $this->ann->id);
        $vote($this->bob, [$pizza, $sushi])->assertUnprocessable();
        $vote($this->bob, [99999])->assertUnprocessable();
        $vote($this->bob, [])->assertJsonPath('message.poll.voters', 1);

        $this->actingAs($this->ann)->postJson("/api/messages/{$poll['id']}/close-poll")->assertForbidden();
        $this->actingAs($this->me)->postJson("/api/messages/{$poll['id']}/close-poll")->assertJsonPath('message.poll.is_closed', true);
        $vote($this->bob, [$pizza])->assertConflict();
    }

    public function test_several_answers_and_anonymous_votes(): void
    {
        $poll = $this->poll(['multiple' => true, 'anonymous' => true]);
        $ids = array_column($poll['poll']['options'], 'id');
        $this->actingAs($this->ann)->putJson("/api/messages/{$poll['id']}/vote", ['option_ids' => [$ids[0], $ids[2]]])
            ->assertJsonPath('message.poll.options.*.votes', [1, 0, 1])->assertJsonPath('message.poll.voters', 1);
        // Not even the person who asked sees who voted.
        $this->actingAs($this->me)->getJson("/api/messages/{$poll['id']}")
            ->assertJsonPath('message.poll.options.0.people', [])->assertJsonPath('message.poll.options.0.is_mine', false);
    }

    public function test_who_may_and_what_is_valid(): void
    {
        $url = "/api/conversations/{$this->group->id}/polls";
        $this->actingAs($this->me)->postJson($url, ['question' => 'Q', 'options' => ['Only one']])->assertUnprocessable();
        $this->postJson($url, ['question' => 'Q', 'options' => ['Same', 'same']])->assertUnprocessable();
        $poll = $this->poll();
        $this->putJson("/api/messages/{$poll['id']}", ['body' => 'Another question'])->assertForbidden();
        $this->postJson("/api/messages/{$poll['id']}/forward", ['conversation_ids' => [$this->group->id]])->assertUnprocessable();
        $this->actingAs(User::factory()->create())->putJson("/api/messages/{$poll['id']}/vote", ['option_ids' => []])->assertNotFound();
        $this->postJson($url, ['question' => 'Q', 'options' => ['A', 'B']])->assertNotFound();

        Role::member()->update(['permissions' => []]);
        Role::forgetCache();
        $this->actingAs($this->me->fresh())->postJson($url, ['question' => 'Q', 'options' => ['A', 'B']])->assertForbidden();
        // Answering is for everyone.
        $this->putJson("/api/messages/{$poll['id']}/vote", ['option_ids' => [$poll['poll']['options'][0]['id']]])->assertOk();
    }
}
