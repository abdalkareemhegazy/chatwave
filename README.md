# ChatWave

Messaging for teams: a Laravel 13 API (`chatwave-api`) and a React 19 + Vite client
(`chatwave-client`).

- English and Arabic, with the whole layout mirrored right to left in Arabic. Choose under
  Settings › Language (or the button on the sign-in pages); the choice is saved to the
  account, so emails and text messages arrive in it too.
- Sign up and sign in with an email address or a phone number (confirmed with a texted
  6-digit code), "keep me signed in", and password reset by email or text message.
- One-to-one conversations; find people by name, exact email address or full phone number.
- Message status on your own messages: one tick when sent, two gray ticks once it reaches
  the other person's app (even if they were offline when you sent it, it's delivered when
  they come back), two blue ticks once they've read it. Read receipts can be turned off.
- Replies, edits and deletes, unread counts, "Online" and "Last seen", and a phone layout.
- Contact info for each chat (select the name at the top): a larger photo, their about
  text and status, and blocking. Close a chat with the X button or Esc, and hide the chat
  list for more room.
- Settings, one page per category: Profile (photo, name, about; a new photo can be zoomed
  and positioned before it's saved), Account (email or phone,
  password), Privacy (read receipts, online status, blocked people), Language, Appearance
  (light, dark or device theme), Voice messages (how exact the speech engine is),
  Notifications, and Devices (where you're signed in, with remote sign-out).
- Roles decide what everyone can do (see [Roles](#roles)), including whether they see
  message status and may turn off read receipts or hide their online status.
- An admin dashboard at `/admin`: activity charts, everyone's accounts (search, filters),
  suspending and restoring accounts, roles and permissions, signing people out everywhere,
  an audit log of admin actions, and a system health page with the production checklist.
- Voice messages turn into text on the person's own device (English and Arabic, free, no
  key): automatically once the speech engine is downloaded, with the words lighting up as
  they play and each word a place to jump to. The same engine types what you say into the
  message box.
- Photos, videos and files: from the + button, by pasting or by dragging them in, up to 10
  at once with a caption and 100 MB each. A full-screen viewer (zoom, swipe, arrow keys),
  and everything shared in a chat under its contact info. Files are private: only people in
  the chat can open them.
- Search every chat at once, including what was said in voice messages and file names. Arabic is matched
  with or without tashkeel and hamza. A result opens the chat at that message.
- Notifications for messages and calls while the app is open in the background, with a soft
  sound; muted chats stay quiet. Installs like an app, and opens without a connection
- Disappearing messages: per chat, new messages delete themselves (files too) after a day, a
  week or 90 days
- Scheduled messages: write now, send later; edit, send at once or cancel until then
- Polls: one or several answers, open or anonymous votes, results that move as people vote
- Voice and video calls in private chats: ringing on every open tab, screen sharing, live
  captions written on your own device, a small window to keep chatting, and missed calls in
  the chat. Sound and picture go straight between the two devices, encrypted
- Groups of up to 256 people: photo, name and description, admins, invite links, @mentions
  that stand out for whoever is named, ticks once everyone has got or seen a message (and
  who exactly, under Message info), and groups where only admins write. New people don't
  see what was said before they joined.
- Forward a message to several chats, star it for yourself, pin it for everyone, see who
  it reached, and delete it for everyone or just for you. React with any emoji.
- Arrange your own chats: pin, mute, archive, clear or delete (right-click a chat, or hold
  it on a phone). Others don't notice, and a new message brings a deleted chat back.
- Real-time with Laravel Reverb: messages, ticks, reactions, edits, "typing…",
  "recording…" and who's online show up at once. Without Reverb, or when it stops, the app
  checks every few seconds instead.

See [AUDIT.md](AUDIT.md) for the October 2026 security audit and what changed.

## Requirements

- PHP 8.4.1 or newer, and Composer
- Node.js 22+

## Run it locally

Two commands, both inside `chatwave-api`. The first gets the copy ready: it installs the
packages for the API and the client, makes `.env`, creates the database with sample people,
and sets up real-time updates. It's safe to run again.

```bash
cd chatwave-api
composer setup
```

The second starts everything in one window (the API, real-time updates, emails, scheduled
messages and the client). Keep it open; Ctrl+C stops it all.

```bash
composer dev
```

Then open http://localhost:5173 and sign in with a [demo account](#demo-accounts).

With the default `MAIL_MAILER=log`, emails (including reset codes) are written to
`storage/logs/laravel.log` instead of being sent.

### On your phone

```bash
composer phone
```

It starts the same things as `composer dev`, and opens the app to phones on the same Wi-Fi:
it prints an address such as `https://192.168.1.49:5173` to open on the phone. On the
computer it's still http://localhost:5173. There is nothing to configure.

- **It has to be that address.** Browsers only give the microphone and the camera to `https`
  pages, so on a plain `http://192.168…` address voice messages, dictation and calls can't
  work. The app says so when you try.
- **The first time, the phone warns that the connection isn't private,** because the
  certificate was made on your own computer. Choose **Advanced**, then **Proceed** (on an
  iPhone: **Show Details**, then **visit this website**).
- **If it doesn't open,** check that both are on the same Wi-Fi, and turn off any VPN on
  either of them. Windows asks once whether Node.js may be reached from your network: allow it.
- Anyone on that Wi-Fi can open the app while this runs, so use it on a network you trust.

### Or start each part yourself

Each in its own terminal. Only the first two are required.

| In | Command | For |
|---|---|---|
| `chatwave-api` | `php artisan serve` | The API, on http://127.0.0.1:8000 |
| `chatwave-client` | `npm run dev` | The client, on http://localhost:5173 |
| `chatwave-api` | `php artisan reverb:start` | Real-time updates (otherwise the app checks every few seconds) |
| `chatwave-api` | `php artisan schedule:work` | Sending scheduled messages on the minute |
| `chatwave-api` | `php artisan queue:work` | Password reset emails |

The client calls `http://127.0.0.1:8000/api` unless `VITE_API_URL` says otherwise
(see `chatwave-client/.env.example`). For a phone, start it with `VITE_PHONE=1` set.

### Demo accounts

Sign in as `test@example.com` with password `password`; it's the admin, so the account
menu has **Admin dashboard**. The other sample people (`maya@`, `daniel@`, `lina@`,
`sam@` and `yuki@example.com`) use the same password, so you can sign in as two people in
two browsers and chat. Omar Khalil signed up with a phone number: choose **Phone**, then
United States and `202 555 0143`.

### Roles

Everyone has exactly one role, and a role is a list of permissions:

| Permission | Allows |
|---|---|
| See message status | Ticks on your messages (sent, delivered, seen) |
| Turn off read receipts | Settings › Privacy › Send read receipts |
| Hide online status | Settings › Privacy › Show when I'm online |
| See who's typing | "typing…" and "recording…" |
| Search messages | Searching inside messages, not only chat names |
| Notifications | Alerts on their computer or phone |
| Disappearing messages | Making a chat's new messages delete themselves |
| Schedule messages | Having a message sent later |
| Create polls | Asking a question with answers to vote on (everyone can vote) |
| Voice calls, Video calls, Share the screen | Starting calls (everyone can answer), the camera, and showing their screen |
| Create groups | Starting group chats |
| Make invite links | Links that let anyone join a group they're an admin of |
| Mention people | Naming people with @ in groups |
| Forward messages | Sending a message on to other chats |
| Star messages | A private list of starred messages |
| Pin messages | Pinning messages to the top of a chat for everyone |
| Organize chats | Pinning, muting, archiving and clearing their own chats, and deleting messages just for themselves |
| Send photos and videos | Photos and videos in chats |
| Send files | Documents and any other files |
| Send voice messages | Recording and sending voice messages |
| Voice to text | Turning voice messages into text, and dictation |
| Overview, People, Moderate, Roles, Activity log, System | Each area of the admin dashboard (any one of them opens `/admin`) |

Built in: **Admin** (every permission, always; can't be changed) and **Member** (the
default for new accounts: every permission outside the dashboard). A sample **Moderator** role
shows a custom one. Manage them under Admin › Roles, and give someone a role from their
page in Admin › People. Changes apply right away. Nobody can give a role permissions they
don't have or change their own role, and only admins can give or take away the Admin role.

The first account is the admin: on an existing database, `php artisan migrate` makes the
oldest account an admin; on a new install, the first person to sign up becomes one. From
the command line:

```bash
php artisan chatwave:make-admin someone@example.com
```

### Text messages

Phone sign-up and phone password resets send a code by text message. In development
(`SMS_DRIVER=log`) nothing is sent: texts are written to `storage/logs/laravel.log`, and
the sign-up screen also shows the code. To send real texts, set `SMS_DRIVER=twilio` with
`TWILIO_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM`.

### Voice to text

The engine is OpenAI's Whisper, running in the browser. The first use downloads it from
Hugging Face (39, 73 or 238 MB, chosen in Settings › Voice messages) and keeps it on the
device; the sound is never sent to a speech service. To host the models yourself, set
`VITE_SPEECH_MODELS_URL`.

The finished text is saved with your account, so it's there on your other devices. The
sender's own text is shown to everyone in the chat; text made by anyone else is shown only
to them.

### Photos, videos and files

Files are sent in 2 MB pieces, so PHP's own upload limits (`upload_max_filesize` is 2 MB by
default) don't need changing, and a dropped connection picks up where it stopped. Photos are
scaled to at most 2560 pixels on the sender's device, which also removes where they were
taken; choose **File** to send the original. The small previews are made there too, so the
server doesn't need the `gd` extension. Everything is kept in `storage/app/private`.

### Languages

The app follows the language picked on the device; otherwise the account's language;
otherwise the browser's (Arabic if it prefers Arabic, else English). The API answers in
the language the app sends (`Accept-Language`), including errors, emails and texts.

To add a language: copy `chatwave-client/src/locales/en.json` to `<code>.json` and
translate it, add it to `LANGUAGES` in `chatwave-client/src/i18n/languages.ts` (with its
direction), add `chatwave-api/lang/<code>.json` (and `lang/<code>/validation.php`), and add
the code to `SetLocale::SUPPORTED` and the profile's `locale` rule in the API.
`npm run check:locales` reports missing or mismatched translations.

## Updating an existing copy

Stop the app first (Ctrl+C), then:

```bash
git pull
cd chatwave-api
composer setup
composer dev
```

## If it doesn't start

- **`php -v` must say 8.4.1 or newer, and `node -v` 22 or newer.** `composer setup` stops
  with "your php version does not satisfy that requirement" otherwise.
- **"Port 5173 is already in use", or "Failed to listen on 127.0.0.1:8000":** the app is
  still running in another window. Close it there (Ctrl+C) and try again.
- **The sign-in page says "Can't reach ChatWave":** the API isn't running. Look for its
  error in the window where `composer dev` runs.
- **"could not find driver":** in `php.ini` (`php --ini` shows where it is), remove the `;`
  before `extension=pdo_sqlite` and `extension=sqlite3`.
- **On a phone, recording says it needs a secure address:** start the app with
  [`composer phone`](#on-your-phone) and open the `https` address it prints.

## If `php artisan migrate` fails

- **It prints nothing, or says "database is locked":** another program has
  `database/database.sqlite` open. Stop `php artisan serve`, `php artisan queue:work` and
  `composer dev` (Ctrl+C), close database viewers (DB Browser for SQLite, TablePlus, a
  VS Code SQLite extension), then try again. If it still happens, restart the computer.
  On Windows, keep the project out of OneDrive-synced folders (such as a synced Desktop).
- Run it inside `chatwave-api`, after `composer install` has finished without errors.
- Check the PHP version with `php -v`. It must be 8.4.1 or newer.
- If `.env` uses MySQL (`DB_CONNECTION=mysql`), make sure the database server is running
  (in XAMPP or Laragon, start MySQL first) and the `DB_*` values match it.
- "Nothing to migrate" means the database is already up to date.

## Checks

```bash
cd chatwave-api && php artisan test && vendor/bin/pint --test
```

```bash
cd chatwave-client && npm run lint && npm run check:locales && npm run build
```

## Configuration

| Variable | Where | Default | Purpose |
|---|---|---|---|
| `VITE_API_URL` | client | `http://127.0.0.1:8000/api` | Where the API is. |
| `CORS_ALLOWED_ORIGINS` | API | `*` | Comma-separated origins allowed to call the API. Set it to the client's origin in production. |
| `TRUSTED_PROXIES` | API | | Behind a proxy that handles HTTPS: its address (comma separated), or `*` when nothing else can reach the API. Links to photos and files then start with `https` too. |
| `AUTH_TOKEN_LIFETIME` | API | `1440` | Minutes a sign-in token lasts. |
| `AUTH_REMEMBER_TOKEN_LIFETIME` | API | `43200` | Minutes it lasts with "Keep me signed in" (30 days). |
| `QUEUE_CONNECTION` | API | `database` | Reset emails and texts need a queue worker; `sync` sends them during the request instead. |
| `BROADCAST_CONNECTION` | API | `log` | `reverb` turns real-time on (`chatwave:setup-realtime` sets it). |
| `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET` | API | | Written by `chatwave:setup-realtime`. |
| `REVERB_HOST`, `REVERB_PORT`, `REVERB_SCHEME` | API | see `.env.example` | How the API reaches Reverb. |
| `CALLS_STUN_URLS` | API | Google's public STUN server | Helps two devices find each other for a call. |
| `CALLS_TURN_URLS`, `CALLS_TURN_SECRET` | API | | A TURN server such as coturn (`turn:turn.example.com:3478`, and its `static-auth-secret`), for calls between networks that allow no direct connection. |
| `SMS_DRIVER` | API | `log` | `log` writes texts to the log (development); `twilio` sends them. |
| `TWILIO_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | API | | Twilio account, and the number (or messaging service SID) texts come from. |

## Deploying

- Set `APP_ENV=production`, `APP_DEBUG=false` and `CORS_ALLOWED_ORIGINS`, and serve both
  apps over HTTPS. If a proxy in front of the API handles HTTPS, set `TRUSTED_PROXIES` too.
- Keep a queue worker running (`php artisan queue:work`).
- Keep Reverb running (`php artisan reverb:start`) behind HTTPS, for real-time.
- Serve `sw.js` and `index.html` with `Cache-Control: no-cache`, so updates arrive at once
  (files in `assets/` never change and can be kept forever). Notifications and installing
  need HTTPS too.
- Calls, like the microphone, only work over HTTPS (or on `localhost`). Without a TURN
  server some mobile and office networks can't connect: see `CALLS_TURN_URLS`.
- Serve the client with `Cross-Origin-Opener-Policy: same-origin` and
  `Cross-Origin-Embedder-Policy: credentialless`. Voice to text works without them, but on
  one processor core, so more slowly.
- Scheduled messages go out on the minute with the scheduler running (`php artisan
  schedule:work` on your own computer; `composer dev` starts it). Without it they go out when
  someone in the chat next has the app open.
- Run the scheduler every minute (`* * * * * php artisan schedule:run`). It prunes expired
  tokens and reset codes.

## Layout

```
chatwave-api/      Laravel API: app/Http (controllers, requests, resources),
                   app/Policies, app/Services, database/migrations, tests/Feature
chatwave-client/   React client: src/pages (sign-in, chat, admin/), src/components/
                   {ui,auth,chat,settings,admin}, src/hooks (data fetching),
                   src/stores (session, theme, outbox), src/i18n + src/locales
                   (English and Arabic)
```
