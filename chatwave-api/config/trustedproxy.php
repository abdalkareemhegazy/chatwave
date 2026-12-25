<?php

/*
| Proxies in front of the API that are believed about which address people opened (https or
| not) and who's asking. Behind a proxy that handles HTTPS, links to photos and files would
| otherwise start with "http://", which browsers refuse on a secure page. Comma-separated
| addresses, or * when nothing but the proxy can reach the API. On your own computer it's
| the client's development server (`composer phone`).
*/
return [
    'proxies' => env('TRUSTED_PROXIES', env('APP_ENV') === 'local' ? '127.0.0.1' : null),
];
