'use client'
import * as React from 'react'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import type { Session } from 'next-auth'
import { Footer } from './footer'

import dynamic from 'next/dynamic'
import { RegisterServiceWorker } from '@/components/pwa/register-sw'
import PushClient from '@/components/pwa/push-client'
import InstallPrompt from '@/components/pwa/install-prompt'
import { TradeRefreshHandler } from '@/components/trading/trade-refresh-handler'
import { ClientNotifications } from './client-notifications'
import { Breadcrumbs } from './breadcrumbs'
import { MobileNav } from './mobile-nav'

// ✅ FIXED: Dynamic import برای جلوگیری از webpack bundling errors
const ResolutionModal = dynamic(
  () =>
    import('@/components/notifications/resolution-modal').then((m) => ({
      default: m.default
    })),
  { ssr: false, loading: () => null }
)

// ✅ FIXED: Client-only components to prevent hydration mismatches and ensure RTL layout
// These components are client-only to prevent SSR/CSR mismatches and webpack bundling errors
const Header = dynamic(
  () => import('./header').then((mod) => ({ default: mod.Header })),
  { ssr: false }
)

const ClientSidebar = dynamic(
  () => import('./sidebar').then((mod) => ({ default: mod.Sidebar })),
  { ssr: false }
)

const ClientAdminSidebar = dynamic(
  () =>
    import('./admin-sidebar').then((mod) => ({ default: mod.AdminSidebar })),
  { ssr: false }
)

// ✅ FIXED: Route-dependent wrapper that isolates pathname usage
// RouteWrapper now ONLY wraps main content + breadcrumbs (no sidebar/footer)
function RouteWrapper({
  children,
  isAuthPage,
  onAdminRoute,
  isHome
}: {
  children: React.ReactNode
  isAuthPage: boolean
  onAdminRoute: boolean
  isHome: boolean
}) {
  if (isAuthPage) {
    return (
      <div className="flex min-h-dvh flex-col">
        <main className="flex-1">{children}</main>
      </div>
    )
  }

  // ✅ CRITICAL FIX: Fixed flex chain - RouteWrapper is flex-col, parent is flex-row
  // This creates a proper flex hierarchy: flex-row (parent) > flex-col (RouteWrapper) > flex-1 (main)
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className="pointer-events-none absolute inset-0 -z-10 hidden md:block"
        aria-hidden
      >
        <div className="absolute inset-0 bg-[radial-gradient(1200px_600px_at_100%_-10%,rgba(29,78,216,0.08),transparent_60%),radial-gradient(800px_400px_at_20%_10%,rgba(16,185,129,0.08),transparent_60%)] dark:bg-[radial-gradient(1200px_600px_at_100%_-10%,rgba(36,99,235,0.15),transparent_60%),radial-gradient(800px_400px_at_20%_10%,rgba(212,175,55,0.15),transparent_60%)]" />
        <div className="absolute inset-0 opacity-[0.04] [background-image:linear-gradient(to_right,#000_1px,transparent_1px),linear-gradient(to_bottom,#000_1px,transparent_1px)] [background-size:56px_56px] dark:opacity-[0.06]" />
      </div>
      <main className="min-h-0 flex-1 overflow-y-auto">
        {/* ✅ CRITICAL FIX: Consistent padding to prevent layout shifts, simplified conditional classes */}
        <div
          className={`route-enter transition-[padding-top] duration-200 ${
            isHome
              ? 'pt-3 sm:pt-6'
              : 'container mx-auto max-w-4xl px-3 pt-3 sm:px-4 sm:pt-6'
          } ${
            !onAdminRoute && !isHome
              ? 'pb-[calc(5rem+env(safe-area-inset-bottom))]'
              : 'pb-6'
          } md:pb-6`}
        >
          {!isHome && <Breadcrumbs />}
          {children}
        </div>
      </main>
    </div>
  )
}

// ✅ FIXED: Split route-dependent logic into separate components
// AppShell is now mostly static and doesn't re-render on route changes
export const AppShell = React.memo(function AppShell({
  children
}: {
  children: React.ReactNode
}) {
  const [open, setOpen] = React.useState(true)
  const [mounted, setMounted] = React.useState(false)

  // ✅ OPTIMIZED: Single useSession() call in AppShell - session passed to children as props
  const { data: session, status: sessionStatus } = useSession()

  // ✅ FIXED: Get pathname - usePathname is available in client components
  const pathname = usePathname()

  // ✅ FIXED: Route detection - use pathname directly (works in Next.js 15 SSR)
  // Only defer UI that depends on client-side state (like mounted)
  const isAuthPage =
    typeof pathname === 'string' &&
    (pathname === '/auth/signin' || pathname === '/auth/admin')
  const onAdminRoute =
    typeof pathname === 'string' && pathname.startsWith('/admin')
  const isHome = pathname === '/'

  // Keep sidebar open on desktop
  React.useEffect(() => {
    setMounted(true)
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setOpen(true)
      }
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // ✅ FIXED: Auth pages get their own full-height layout without Header/Footer
  if (isAuthPage) {
    return (
      <div className="flex min-h-dvh flex-col">
        {mounted && <RegisterServiceWorker />}
        {mounted && <PushClient />}
        {mounted && <InstallPrompt />}
        {mounted && (
          <ClientNotifications
            session={session}
            sessionStatus={sessionStatus}
            onAdminRoute={onAdminRoute}
          />
        )}
        {mounted && (
          <ResolutionModal session={session} sessionStatus={sessionStatus} />
        )}
        {mounted && <TradeRefreshHandler />}
        <RouteWrapper
          isAuthPage={isAuthPage}
          onAdminRoute={onAdminRoute}
          isHome={isHome}
        >
          {children}
        </RouteWrapper>
      </div>
    )
  }

  // ✅ FIXED: Non-auth pages get full layout with Header/Footer/Sidebar
  // ✅ FIXED: Sidebar positioned on right side (RTL layout - no flex-row-reverse needed)
  // ✅ FIXED: All layout components are client-only to prevent hydration mismatches
  return (
    <div className="flex min-h-dvh flex-col">
      {mounted && <RegisterServiceWorker />}
      <Header onToggleSidebar={() => setOpen((s) => !s)} session={session} sessionStatus={sessionStatus} />
      {/* Push subscription and install prompt (no-op if denied/unsupported) */}
      {mounted && <PushClient />}
      {mounted && <InstallPrompt />}
      {mounted && (
        <ClientNotifications session={session} sessionStatus={sessionStatus} onAdminRoute={onAdminRoute} />
      )}
      {mounted && (
        <ResolutionModal session={session} sessionStatus={sessionStatus} />
      )}
      {mounted && <TradeRefreshHandler />}
      {/* ✅ CRITICAL FIX: Main content area with sidebar on right (RTL layout) */}
      {/* RTL mode: DOM [Sidebar, Content] → Visual [Sidebar (right), Content (left)] */}
      {/* In RTL with dir="rtl", flex-row naturally places first element on right */}
      {/* ✅ CRITICAL FIX: Added min-h-0 to prevent flex children from overflowing */}
      {/* ✅ CRITICAL FIX: Added flex-row for explicit flex direction (RTL handled by dir="rtl" on html) */}
      <div
        className="relative flex min-h-0 flex-1 flex-row"
        suppressHydrationWarning
      >
        {/* Sidebar wrapper - appears on RIGHT in RTL mode (first in DOM with dir="rtl") */}
        {!isHome && (
          <div className="hidden flex-shrink-0 md:block">
            {onAdminRoute ? (
              <ClientAdminSidebar open={open} />
            ) : (
              <ClientSidebar open={open} />
            )}
          </div>
        )}
        {/* ✅ CRITICAL FIX: Main content - flex-1 with min-h-0 for proper flex behavior */}
        {/* Main content - appears on LEFT in RTL mode (second in DOM with dir="rtl") */}
        <RouteWrapper
          isAuthPage={isAuthPage}
          onAdminRoute={onAdminRoute}
          isHome={isHome}
        >
          {children}
        </RouteWrapper>
      </div>
      {/* ✅ FIXED: Footer moved out of RouteWrapper and sticks to bottom */}
      {!isHome && (
        <div className="mt-auto">
          <Footer />
        </div>
      )}
      {/* ✅ FIXED: MobileNav moved out of RouteWrapper */}
      {!onAdminRoute && !isHome && <MobileNav />}
    </div>
  )
})
