'use client'
import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, ChevronLeft } from 'lucide-react'

// Persian labels for routes
const routeLabels: Record<string, string> = {
  dashboard: 'داشبورد',
  trade: 'خرید و فروش',
  transfer: 'حواله',
  transactions: 'تراکنش‌ها',
  funds: 'واریز و برداشت',
  deposit: 'واریز',
  withdraw: 'برداشت',
  admin: 'مدیریت',
  customers: 'مشتریان',
  products: 'محصولات',
  pricing: 'قیمت‌گذاری',
  settings: 'تنظیمات',
  requests: 'درخواست‌ها',
  analytics: 'آنالیتیکس',
  inventory: 'موجودی',
  reports: 'گزارش‌ها',
  allocation: 'تخصیص دارایی',
  pending: 'در انتظار',
  auth: 'احراز هویت',
  signin: 'ورود',
  sms: 'پیامک',
  activity: 'فعالیت‌ها',
  fraud: 'تقلب',
  reconciliation: 'تسویه',
  descriptions: 'توضیحات',
  monitoring: 'مانیتورینگ'
}

// ✅ FIXED: Isolated component that uses usePathname()
// Only this component re-renders on route changes, not AppShell
export const Breadcrumbs = React.memo(function Breadcrumbs() {
  const pathname = usePathname()
  const isAuthPage =
    typeof pathname === 'string' &&
    (pathname === '/auth/signin' || pathname === '/auth/admin')
  const isHome = pathname === '/'

  const crumbs = React.useMemo(() => {
    if (isAuthPage || isHome) return []
    const parts = (pathname || '/').split('/').filter(Boolean)
    const acc: { href: string; label: string; isLast: boolean }[] = []
    let href = ''
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]
      href += '/' + p
      // Use Persian label if available, otherwise use original
      const label = routeLabels[p] || p
      acc.push({ href, label, isLast: i === parts.length - 1 })
    }
    return acc
  }, [pathname, isAuthPage, isHome])

  if (isAuthPage || isHome || !crumbs.length) return null

  return (
    <nav
      aria-label="مسیر صفحه"
      className="mb-4 flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-100 bg-white/90 px-3 py-2 text-xs backdrop-blur-lg dark:border-slate-700/50 dark:bg-[#0b1f3f]/90 sm:mb-5 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm md:border-0 md:bg-transparent md:px-0 md:py-0 md:backdrop-blur-none dark:md:bg-transparent"
    >
      <Link
        href="/"
        className="flex items-center gap-1 rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-amber-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-amber-400 sm:p-1.5"
        prefetch
        aria-label="صفحه اصلی"
      >
        <Home className="size-3.5 sm:size-4" />
        <span className="hidden sm:inline">خانه</span>
      </Link>

      {crumbs.map((c) => (
        <React.Fragment key={c.href}>
          <ChevronLeft
            className="size-3.5 shrink-0 text-slate-300 dark:text-slate-600 sm:size-4"
            aria-hidden="true"
          />
          {c.isLast ? (
            <span className="max-w-[100px] truncate rounded-md bg-slate-100 px-1.5 py-0.5 font-medium text-slate-800 dark:bg-slate-800 dark:text-white sm:max-w-none sm:rounded-lg sm:px-2 sm:py-1">
              {c.label}
            </span>
          ) : (
            <Link
              href={c.href}
              className="max-w-[80px] truncate rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-amber-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-amber-400 sm:max-w-none sm:rounded-lg sm:p-1.5"
              prefetch
            >
              {c.label}
            </Link>
          )}
        </React.Fragment>
      ))}
    </nav>
  )
})
