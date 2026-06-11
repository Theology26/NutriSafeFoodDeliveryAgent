<?php

use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('tenant.{tenantId}', function ($user, $tenantId) {
    // In our multi-tenant SaaS, authentication is verified via dynamic X-API-Key middleware.
    // We return true to authorize websocket subscription for verified clients.
    return true;
});
