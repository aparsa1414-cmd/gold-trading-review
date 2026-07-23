'use client'

import { useState, useEffect, type ReactNode } from 'react'
import dynamic from 'next/dynamic'

// ✅ FIXED: Dynamic import to prevent webpack module resolution issues
const UnifiedNotificationProvider = dynamic(
  () => import('@/contexts/unified-notification-provider').then(mod => mod.UnifiedNotificationProvider),
  { ssr: false }
)

type Props = {
  children: ReactNode
}

/**
 * Wraps the app with the unified notifications context so that
 * hooks like useUnifiedNotifications/useNotifications work safely.
 * 
 * ✅ FIXED: Now hooks return default no-op values during SSR/pre-mount,
 * so we always render children. The provider only activates client-side.
 */
export function UnifiedNotificationProviderWrapper({ children }: Props) {
  const [mounted, setMounted] = useState(false)
  
  useEffect(() => {
    setMounted(true)
  }, [])
  
  // During SSR/pre-mount, render children directly
  // Hooks will return default no-op values (won't throw)
  if (!mounted) {
    return <>{children}</>
  }
  
  // After mount, wrap with actual provider
  return <UnifiedNotificationProvider>{children}</UnifiedNotificationProvider>
}

export default UnifiedNotificationProviderWrapper
