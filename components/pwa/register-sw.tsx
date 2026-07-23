'use client'
import * as React from 'react'

export function RegisterServiceWorker() {
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    if ('serviceWorker' in navigator) {
      // Avoid SW interference in development; unregister any existing SWs
      if (process.env.NODE_ENV !== 'production') {
        try {
          navigator.serviceWorker
            .getRegistrations?.()
            .then((regs) => regs.forEach((r) => r.unregister()))
        } catch {}
        return
      }
      const register = async () => {
        try {
          await navigator.serviceWorker.register('/sw.js', { scope: '/' })
        } catch (e) {
          // noop
        }
      }
      register()
    }
  }, [])

  return null
}
