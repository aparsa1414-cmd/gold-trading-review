'use client'
import { Component, type ReactNode, type ErrorInfo } from 'react'
import dynamic from 'next/dynamic'
import type { Session } from 'next-auth'

// ✅ FIXED: Dynamic import برای جلوگیری از webpack bundling errors
const ClientNotificationsInner = dynamic(
  () =>
    import('./client-notifications-inner').then((m) => ({
      default: m.ClientNotificationsInner
    })),
  { ssr: false, loading: () => null }
)

// ✅ FIXED: Error Boundary برای ClientNotifications
class ClientNotificationsErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ClientNotifications error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return null
    }

    return this.props.children
  }
}

// ✅ FIXED: Export با Error Boundary و Dynamic Import
export function ClientNotifications({
  session,
  sessionStatus,
  onAdminRoute
}: {
  session?: Session | null
  sessionStatus?: 'authenticated' | 'unauthenticated' | 'loading'
  onAdminRoute?: boolean
}) {
  const isAuthenticated = sessionStatus === 'authenticated' && !!session?.user
  const role = (session?.user as any)?.role
  const isAdminUser = role === 'ADMIN' || role === 'SUPER_ADMIN'

  if (!isAuthenticated || isAdminUser || onAdminRoute) {
    return null
  }

  return (
    <ClientNotificationsErrorBoundary>
      <ClientNotificationsInner
        session={session}
        sessionStatus={sessionStatus}
      />
    </ClientNotificationsErrorBoundary>
  )
}
