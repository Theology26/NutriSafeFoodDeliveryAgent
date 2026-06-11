<?php

namespace App\Http\Controllers;

use App\Events\RealtimeNotificationEvent;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class ChatController extends Controller
{
    public function broadcastMessage(Request $request)
    {
        $tenant = $request->attributes->get('tenant');
        if (!$tenant) {
            return response()->json(['error' => 'Tenant context not resolved'], Response::HTTP_BAD_REQUEST);
        }

        $message = $request->input('message');
        if (!$message) {
            return response()->json(['error' => 'Message field is required'], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $sender = $request->input('sender', 'System');

        // Dispatch the broadcast event
        event(new RealtimeNotificationEvent($tenant->id, $message, [
            'sender' => $sender,
            'timestamp' => now()->toIso8601String()
        ]));

        return response()->json([
            'status' => 'Broadcasted successfully',
            'message' => $message,
            'sender' => $sender
        ]);
    }
}
