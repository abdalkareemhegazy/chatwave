<?php

use App\Models\Call;
use App\Services\CallService;
use App\Services\ExpiredMessages;
use App\Services\ScheduledMessages;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Housekeeping. Requires the scheduler: `php artisan schedule:work` locally, or a cron entry in production.
Schedule::call(fn (ExpiredMessages $expired) => $expired->purge())->everyTenMinutes()->name('remove-expired-messages');
Schedule::call(fn (ScheduledMessages $scheduled) => $scheduled->sendDue())->everyMinute()->name('send-scheduled-messages');
Schedule::call(fn (CallService $calls) => Call::active()->get()->each(fn (Call $call) => $calls->endIfStale($call)))
    ->everyMinute()->name('end-abandoned-calls'); // so a missed call shows up even if neither app asks
Schedule::command('sanctum:prune-expired --hours=24')->daily();
Schedule::command('model:prune')->daily(); // expired password reset codes
