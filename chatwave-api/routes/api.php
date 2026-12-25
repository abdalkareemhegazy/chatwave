<?php

use App\Http\Controllers\Api\Admin\ActivityController as AdminActivityController;
use App\Http\Controllers\Api\Admin\ModerationController as AdminModerationController;
use App\Http\Controllers\Api\Admin\OverviewController as AdminOverviewController;
use App\Http\Controllers\Api\Admin\RoleController as AdminRoleController;
use App\Http\Controllers\Api\Admin\SystemController as AdminSystemController;
use App\Http\Controllers\Api\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AvatarController;
use App\Http\Controllers\Api\BlockController;
use App\Http\Controllers\Api\CallController;
use App\Http\Controllers\Api\ConversationController;
use App\Http\Controllers\Api\ConversationSettingsController;
use App\Http\Controllers\Api\GroupController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\MessageActionController;
use App\Http\Controllers\Api\MessageController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\PollController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\ReactionController;
use App\Http\Controllers\Api\RealtimeController;
use App\Http\Controllers\Api\ScheduledMessageController;
use App\Http\Controllers\Api\SearchController;
use App\Http\Controllers\Api\SessionController;
use App\Http\Controllers\Api\TranscriptController;
use App\Http\Controllers\Api\UploadController;
use App\Http\Controllers\Api\UserController;
use App\Http\Middleware\EnsureAccountIsActive;
use App\Http\Middleware\RecordPresence;
use Illuminate\Support\Facades\Route;

// Every API route is also limited to 300 requests per minute per user, or 120 per address when
// signed out (the "api" limiter).

// Public routes
Route::prefix('auth')->group(function () {
    Route::middleware('throttle:auth')->group(function () {
        Route::post('/register', [AuthController::class, 'register']);
        Route::post('/login', [AuthController::class, 'login']);
    });

    // Signing up with a phone number starts by texting a code to it.
    Route::post('/register/code', [AuthController::class, 'sendRegistrationCode'])
        ->middleware('throttle:code-send');

    // Password reset by email, or by text message for phone accounts.
    Route::post('/password/otp', [PasswordResetController::class, 'send'])
        ->middleware('throttle:code-send');
    Route::post('/password/otp/verify', [PasswordResetController::class, 'verify'])
        ->middleware('throttle:code-check');
    Route::post('/password/reset', [PasswordResetController::class, 'reset'])
        ->middleware('throttle:code-check');
});

// Profile photos (public, so <img> tags can load them). Only random upload names match.
Route::get('/avatars/{file}', [AvatarController::class, 'show'])
    ->where('file', '[A-Za-z0-9]{20,64}\.(jpg|jpeg|png|webp)')
    ->name('avatars.show');

// Temporary links to a message's file, made for one person (see MediaController::link).
Route::get('/media/{media}/open', [MediaController::class, 'open'])
    ->whereNumber('media')
    ->middleware('signed')
    ->withoutMiddleware('throttle:api')
    ->name('media.open');

// Protected routes. Suspended accounts are turned away; RecordPresence keeps "online" and
// "last seen" current.
Route::post('/calls/{call}/leave/{user}', [CallController::class, 'leave'])->middleware('signed')->name('calls.leave');

Route::middleware(['auth:sanctum', EnsureAccountIsActive::class, RecordPresence::class])->group(function () {

    // Auth
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);

    // Your profile and settings (the third throttle argument keeps the counters separate)
    Route::patch('/profile', [ProfileController::class, 'update']);
    Route::post('/profile/avatar', [ProfileController::class, 'updateAvatar'])
        ->middleware('throttle:10,1,avatar');
    Route::delete('/profile/avatar', [ProfileController::class, 'destroyAvatar']);
    Route::put('/profile/password', [ProfileController::class, 'updatePassword'])
        ->middleware('throttle:6,1,password');

    // Devices you're signed in on
    Route::get('/sessions', [SessionController::class, 'index']);
    Route::delete('/sessions', [SessionController::class, 'destroyOthers']);
    Route::delete('/sessions/{session}', [SessionController::class, 'destroy'])->whereNumber('session');

    // People search, for starting conversations
    Route::get('/users', [UserController::class, 'index']);

    // Blocking
    Route::get('/blocks', [BlockController::class, 'index']);
    Route::post('/users/{user}/block', [BlockController::class, 'store']);
    Route::delete('/users/{user}/block', [BlockController::class, 'destroy']);

    // Conversations
    Route::get('/conversations', [ConversationController::class, 'index']);
    Route::post('/conversations', [ConversationController::class, 'store']);
    Route::get('/conversations/{conversation}', [ConversationController::class, 'show'])
        ->can('view', 'conversation');
    Route::delete('/conversations/{conversation}', [ConversationController::class, 'destroy'])
        ->can('leave', 'conversation');

    Route::put('/conversations/{conversation}/disappearing', [ConversationController::class, 'setDisappearing'])
        ->can('view', 'conversation');

    // Groups
    Route::post('/groups', [GroupController::class, 'store'])->middleware('throttle:20,1,groups');
    Route::controller(GroupController::class)->prefix('/conversations/{conversation}')->group(function () {
        Route::get('/members', 'members')->can('view', 'conversation');
        Route::middleware('can:edit,conversation')->group(function () {
            Route::patch('/group', 'update');
            Route::post('/group/avatar', 'updateAvatar')->middleware('throttle:10,1,avatar');
            Route::delete('/group/avatar', 'destroyAvatar');
            Route::post('/members', 'addMembers');
        });
        Route::middleware('can:manage,conversation')->group(function () {
            Route::patch('/group/settings', 'settings');
            Route::post('/group/invite', 'storeInvite');
            Route::delete('/group/invite', 'destroyInvite');
            Route::patch('/members/{user}', 'updateMember');
            Route::delete('/members/{user}', 'removeMember');
        });
    });
    Route::get('/invites/{token}', [GroupController::class, 'showInvite'])->middleware('throttle:30,1,invites');
    Route::post('/invites/{token}/join', [GroupController::class, 'join'])->middleware('throttle:30,1,invites');

    // Messages
    Route::get('/conversations/{conversation}/messages', [MessageController::class, 'index'])
        ->can('view', 'conversation');
    Route::post('/conversations/{conversation}/messages', [MessageController::class, 'store'])
        ->can('send', 'conversation');
    Route::post('/conversations/{conversation}/read', [MessageController::class, 'markAsRead'])
        ->can('view', 'conversation');
    Route::put('/messages/{message}', [MessageController::class, 'update'])
        ->can('update', 'message');
    Route::delete('/messages/{message}', [MessageController::class, 'destroy'])
        ->can('delete', 'message');

    Route::get('/messages/{message}', [MessageController::class, 'show'])
        ->can('view', 'message');

    Route::post('/messages/{message}/forward', [MessageActionController::class, 'forward'])
        ->can('view', 'message');
    Route::put('/messages/{message}/star', [MessageActionController::class, 'star'])
        ->can('view', 'message');
    Route::delete('/messages/{message}/star', [MessageActionController::class, 'unstar'])
        ->can('view', 'message');
    Route::get('/starred', [MessageActionController::class, 'starred']);
    Route::put('/messages/{message}/pin', [MessageActionController::class, 'pin'])
        ->can('pin', 'message');
    Route::delete('/messages/{message}/pin', [MessageActionController::class, 'unpin'])
        ->can('pin', 'message');
    Route::get('/conversations/{conversation}/pins', [MessageActionController::class, 'pins'])
        ->can('view', 'conversation');
    Route::post('/messages/{message}/hide', [MessageActionController::class, 'hide'])
        ->can('view', 'message');
    Route::get('/messages/{message}/info', [MessageActionController::class, 'info'])
        ->can('view', 'message');

    // Messages to send later
    Route::get('/conversations/{conversation}/scheduled', [ScheduledMessageController::class, 'index'])
        ->can('view', 'conversation');
    Route::post('/conversations/{conversation}/scheduled', [ScheduledMessageController::class, 'store'])
        ->can('send', 'conversation');
    Route::patch('/scheduled/{scheduled}', [ScheduledMessageController::class, 'update']);
    Route::post('/scheduled/{scheduled}/send', [ScheduledMessageController::class, 'sendNow']);
    Route::delete('/scheduled/{scheduled}', [ScheduledMessageController::class, 'destroy']);

    // Polls
    Route::post('/conversations/{conversation}/polls', [PollController::class, 'store'])
        ->can('send', 'conversation');
    Route::put('/messages/{message}/vote', [PollController::class, 'vote'])
        ->can('view', 'message')
        ->can('react', 'message');
    Route::post('/messages/{message}/close-poll', [PollController::class, 'close'])
        ->can('view', 'message');

    // How you arrange a chat for yourself
    Route::patch('/conversations/{conversation}/settings', [ConversationSettingsController::class, 'update'])
        ->can('view', 'conversation');
    Route::delete('/conversations/{conversation}/history', [ConversationSettingsController::class, 'clear'])
        ->can('view', 'conversation');

    // Calls
    Route::post('/conversations/{conversation}/calls', [CallController::class, 'store'])
        ->can('send', 'conversation')
        ->middleware('throttle:20,1,calls');
    Route::get('/calls/current', [CallController::class, 'current']);
    Route::controller(CallController::class)->prefix('/calls/{call}')->whereNumber('call')->group(function () {
        Route::get('/', 'show');
        Route::post('/accept', 'accept');
        Route::post('/end', 'end');
        Route::post('/signals', 'signal');
    });

    // Real-time updates
    Route::get('/realtime', [RealtimeController::class, 'show']);
    Route::post('/conversations/{conversation}/activity', [RealtimeController::class, 'activity'])
        ->can('send', 'conversation');
    Route::post('/presence/leave', [RealtimeController::class, 'leave'])
        ->withoutMiddleware(RecordPresence::class);

    // Your emoji reaction to a message (one per person per message)
    Route::put('/messages/{message}/reaction', [ReactionController::class, 'update'])
        ->can('react', 'message');
    Route::delete('/messages/{message}/reaction', [ReactionController::class, 'destroy'])
        ->can('react', 'message');

    // Files for a message, sent in pieces first
    Route::post('/uploads', [UploadController::class, 'store']);
    Route::put('/uploads/{upload}', [UploadController::class, 'append'])->whereUlid('upload');
    Route::delete('/uploads/{upload}', [UploadController::class, 'destroy'])->whereUlid('upload');

    // Photos, videos, files and recordings: private, so the app downloads them with the viewer's token
    Route::get('/media/{media}', [MediaController::class, 'show'])
        ->whereNumber('media')
        ->can('view', 'media')
        ->name('media.show');
    Route::get('/media/{media}/thumbnail', [MediaController::class, 'thumbnail'])
        ->whereNumber('media')
        ->can('view', 'media');
    Route::get('/media/{media}/link', [MediaController::class, 'link'])
        ->whereNumber('media')
        ->can('view', 'media');
    Route::get('/conversations/{conversation}/media', [MediaController::class, 'shared'])
        ->can('view', 'conversation');
    // What's said in a voice message, as the person's own device heard it
    Route::put('/media/{media}/transcript', [TranscriptController::class, 'update'])
        ->whereNumber('media')
        ->can('transcribe', 'media');

    // Find messages in all of your conversations
    Route::get('/search', SearchController::class)->middleware('throttle:60,1,search');

    // Admin dashboard. Role-based: each area needs its own permission (App\Enums\Permission).
    Route::prefix('admin')->middleware('can:admin')->group(function () {
        Route::get('/overview', AdminOverviewController::class)->middleware('can:admin.overview');

        Route::middleware('can:admin.people')->group(function () {
            Route::get('/users', [AdminUserController::class, 'index']);
            Route::get('/users/{user}', [AdminUserController::class, 'show']);
        });

        Route::middleware('can:admin.moderate')->group(function () {
            Route::post('/users/{user}/suspension', [AdminModerationController::class, 'suspend']);
            Route::delete('/users/{user}/suspension', [AdminModerationController::class, 'restore']);
            Route::delete('/users/{user}/sessions', [AdminModerationController::class, 'signOut']);
        });

        // Anyone in the dashboard may read the list of roles (for names and filters).
        Route::get('/roles', [AdminRoleController::class, 'index']);

        Route::middleware('can:admin.roles')->group(function () {
            Route::put('/users/{user}/role', [AdminModerationController::class, 'updateRole']);
            Route::post('/roles', [AdminRoleController::class, 'store']);
            Route::put('/roles/{role}', [AdminRoleController::class, 'update']);
            Route::delete('/roles/{role}', [AdminRoleController::class, 'destroy']);
        });

        Route::get('/activity', AdminActivityController::class)->middleware('can:admin.activity');
        Route::get('/system', AdminSystemController::class)->middleware('can:admin.system');
    });
});
