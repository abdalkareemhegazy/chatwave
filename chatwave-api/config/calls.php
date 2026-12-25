<?php

/*
| Calls go straight between the two devices. STUN servers tell a device its own public
| address, so two homes can find each other. Some networks (offices, some mobile ones)
| allow no direct connection at all: calls there need a TURN server that passes them on,
| such as coturn. See README.md.
*/
return [
    'stun' => array_values(array_filter(array_map('trim', explode(',', (string) env('CALLS_STUN_URLS', 'stun:stun.l.google.com:19302'))))),

    'turn' => [
        'urls' => array_values(array_filter(array_map('trim', explode(',', (string) env('CALLS_TURN_URLS', ''))))),
        // coturn's "static-auth-secret": people get a password that works for a day.
        'secret' => env('CALLS_TURN_SECRET'),
        // Or one fixed name and password.
        'username' => env('CALLS_TURN_USERNAME'),
        'password' => env('CALLS_TURN_PASSWORD'),
    ],
];
