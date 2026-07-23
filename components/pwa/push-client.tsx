'use client'
import * as React from 'react'

function PushClient() {
  React.useEffect(() => {
    const run = async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return
      const reg = await navigator.serviceWorker.ready
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') return
      // Skip push subscription if no VAPID key is configured
      if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) {
        return
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      })
      try {
        await fetch('/api/push/subscribe', {
          method: 'POST',
          body: JSON.stringify(sub)
        })
      } catch {}
    }
    run()
  }, [])
  return null
}

export default PushClient
