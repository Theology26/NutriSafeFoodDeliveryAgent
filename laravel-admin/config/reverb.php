<?php

return [

    'default' => 'reverb',

    'servers' => [

        'reverb' => [
            'host' => env('REVERB_SERVER_HOST', '0.0.0.0'),
            'port' => env('REVERB_SERVER_PORT', 8001),
            'hostname' => env('REVERB_SERVER_HOSTNAME'),
            'keep_alive' => 30,
            'max_message_size' => 10000,
            'scaling' => [
                'enabled' => false,
                'channel' => 'reverb',
                'server' => [],
            ],
            'pulse' => [
                'enabled' => false,
            ],
            'pulse_ingest_interval' => 15,
        ],

    ],

    'apps' => [

        [
            'key' => env('REVERB_APP_KEY'),
            'ping_interval' => env('REVERB_APP_PING_INTERVAL', 30),
            'allowed_origins' => ['*'],
            'app_id' => env('REVERB_APP_ID'),
            'secret' => env('REVERB_APP_SECRET'),
            'capacity' => null,
            'enable_client_messages' => false,
        ],

    ],

];
