'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'

/**
 * Global handler for trade submission events
 * This component listens for trade-submitted events and refreshes the dashboard
 * when a trade is submitted, regardless of which page the user is on.
 */

// ✅ FIXED: Global singleton using globalThis to survive Fast Refresh and Hot Reload
const globalObj = globalThis as any

if (!globalObj.__TRADE_REFRESH_SINGLETON__) {
  globalObj.__TRADE_REFRESH_SINGLETON__ = { registered: false, handler: null }
}

const TRADE_SINGLETON = globalObj.__TRADE_REFRESH_SINGLETON__

export function TradeRefreshHandler() {
  const pathname = usePathname()
  const router = useRouter()

  // ✅ FIXED: Ref to distinguish Strict Mode fake unmount from real unmount
  const strictModePassRef = React.useRef(false)

  React.useEffect(() => {
    // ✅ FIXED: Only register listener once globally (even with React Strict Mode, Fast Refresh, Hot Reload)
    if (TRADE_SINGLETON.registered) {
      return
    }

    const handleTradeSubmitted = async (event: Event) => {
      const customEvent = event as CustomEvent<{
        tradeId: string
        timestamp: number
      }>

      // If user is on dashboard, refresh the page data
      if (pathname === '/dashboard') {
        router.refresh()
      }
    }

    if (typeof window !== 'undefined') {
      TRADE_SINGLETON.handler = handleTradeSubmitted as EventListener
      window.addEventListener('trade-submitted', TRADE_SINGLETON.handler)
      TRADE_SINGLETON.registered = true
    }

    return () => {
      // ✅ FIXED: Only cleanup on real unmount, not during Strict Mode test cycle
      if (strictModePassRef.current) {
        // This is a real unmount, perform actual cleanup
        if (
          typeof window !== 'undefined' &&
          TRADE_SINGLETON.handler &&
          TRADE_SINGLETON.registered
        ) {
          window.removeEventListener('trade-submitted', TRADE_SINGLETON.handler)
          TRADE_SINGLETON.registered = false
          TRADE_SINGLETON.handler = null
        }
      } else {
        // This is likely Strict Mode test unmount, mark it but don't cleanup yet
        strictModePassRef.current = true
      }
    }
  }, [pathname, router])

  return null // This component doesn't render anything
}
