import Echo from 'laravel-echo'
import Pusher from 'pusher-js'

window.Pusher = Pusher

let echoInstance = null

export function initEcho(apiKey, tenantId, laravelUrl) {
  if (echoInstance) {
    try {
      echoInstance.disconnect()
    } catch (e) {
      console.warn("Echo disconnect issue:", e)
    }
    echoInstance = null
  }

  const laravelBaseUrl = laravelUrl

  echoInstance = new Echo({
    broadcaster: 'reverb',
    key: 'nutrisafe_key',
    wsHost: window.location.hostname || 'localhost',
    wsPort: 8001,
    wssPort: 8001,
    forceTLS: false,
    enabledTransports: ['ws', 'wss'],
    authEndpoint: `${laravelBaseUrl}/api/broadcasting/auth`,
    auth: {
      headers: {
        'X-API-Key': apiKey
      }
    }
  })

  return echoInstance
}

export function getEcho() {
  return echoInstance
}
