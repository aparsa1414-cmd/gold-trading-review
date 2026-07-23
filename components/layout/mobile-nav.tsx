'use client'
import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, ArrowLeftRight, FileText, Wallet, Send } from 'lucide-react'

// ✅ FIXED: Isolated component that uses usePathname()
// Only this component re-renders on route changes, not AppShell
export const MobileNav = React.memo(function MobileNav() {
  const pathname = usePathname()
  const isAuthPage =
    typeof pathname === 'string' &&
    (pathname === '/auth/signin' || pathname === '/auth/admin')
  const onAdminRoute =
    typeof pathname === 'string' && pathname.startsWith('/admin')
  const isHome = pathname === '/'

  const items = React.useMemo(
    () => [
      { href: '/dashboard', label: 'داشبورد', icon: Home },
      { href: '/trade', label: 'معاملات', icon: ArrowLeftRight },
      { href: '/transfer', label: 'حواله', icon: Send },
      { href: '/transactions', label: 'صورت‌حساب', icon: FileText },
      { href: '/funds', label: 'واریز/برداشت', icon: Wallet }
    ],
    []
  )

  const isActive = React.useCallback(
    (href: string) =>
      typeof pathname === 'string' &&
      (pathname === href || pathname.startsWith(href + '/')),
    [pathname]
  )

  if (onAdminRoute || isAuthPage || isHome) return null

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t bg-white/95 shadow-lg shadow-black/5 backdrop-blur-lg supports-[backdrop-filter]:bg-white/90 dark:border-amber-500/20 dark:bg-[#0b1f3f]/95 dark:shadow-black/20 md:hidden"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.75rem)' }}
      aria-label="منوی اصلی موبایل"
    >
      <div className="mx-auto flex h-14 max-w-screen-sm items-stretch justify-around px-2">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(href)
          return (
            <Link
              key={href}
              href={href}
              prefetch
              className={`relative flex min-h-[48px] w-16 flex-col items-center justify-center gap-0.5 rounded-lg transition-all duration-200 ${
                active
                  ? 'bg-amber-50/80 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-amber-600 active:scale-95 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-amber-400'
              }`}
              aria-current={active ? 'page' : undefined}
              aria-label={label}
            >
              {/* Active indicator line */}
              {active && (
                <span className="absolute inset-x-2 top-0 h-0.5 rounded-full bg-gradient-to-r from-amber-500 to-amber-400 shadow-sm shadow-amber-500/30" />
              )}
              <Icon
                className={`size-5 transition-all duration-200 ${active ? 'text-amber-600 dark:text-amber-400' : ''}`}
              />
              <span
                className={`text-[11px] leading-tight ${active ? 'font-bold' : 'font-medium'}`}
              >
                {label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
})
