'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import {
  Home,
  Wallet,
  ArrowLeftRight,
  FileText,
  LogOut,
  Send,
  CreditCard,
  TrendingUp
} from 'lucide-react'

// Memoized icon component for better performance
const MemoizedIcon = React.memo(
  ({
    Icon,
    className
  }: {
    Icon: React.ComponentType<any>
    className: string
  }) => <Icon className={className} />
)
MemoizedIcon.displayName = 'MemoizedIcon'

export const Sidebar = React.memo(function Sidebar({
  open
}: {
  open: boolean
}) {
  const pathname = usePathname()
  const router = useRouter()

  // ✅ FIXED: Prefetch frequently used pages when sidebar mounts
  React.useEffect(() => {
    // Prefetch all customer pages for faster navigation
    router.prefetch('/dashboard')
    router.prefetch('/trade')
    router.prefetch('/transfer')
    router.prefetch('/transactions')
    router.prefetch('/funds')
  }, [router])

  const links = React.useMemo(
    () =>
      [
        { label: 'اصلی', type: 'section' },
        { href: '/dashboard', label: 'داشبورد', icon: Home },
        {
          href: '/trade',
          label: 'خرید و فروش (معاملات)',
          icon: ArrowLeftRight
        },
        { href: '/transfer', label: 'حواله', icon: Send },
        { label: 'مالی', type: 'section' },
        { href: '/funds', label: 'واریز و برداشت', icon: Wallet },
        { href: '/transactions', label: 'موجودی و تراکنش‌ها', icon: FileText },
        { href: '/deposit', label: 'واریز وجه', icon: CreditCard },
        { href: '/withdraw', label: 'برداشت وجه', icon: TrendingUp }
      ] as Array<any>,
    []
  )

  const isActive = React.useCallback(
    (href: string) => {
      if (typeof pathname !== 'string') return false
      return pathname === href || pathname.startsWith(href + '/')
    },
    [pathname]
  )

  const handlePrefetch = React.useCallback(
    (href?: string) => {
      if (!href) return
      router.prefetch(href)
    },
    [router]
  )

  return (
    <aside
      className={cn(
        'relative overflow-hidden border-l shadow-xl transition-[width] duration-300 ease-in-out md:sticky md:top-16 md:h-[calc(100vh-4rem)]',
        // Light mode: clean white with subtle gradient
        'border-slate-200/80 bg-gradient-to-b from-white via-white to-slate-50/80 text-foreground backdrop-blur-xl',
        // Dark mode: deep glass with brand tint and golden accent
        'dark:border-amber-500/20 dark:bg-gradient-to-b dark:from-[#0b1f3f]/95 dark:via-[#0b1f3f]/90 dark:to-[#0a1a35]/95 dark:text-white dark:backdrop-blur-xl',
        open ? 'w-64' : 'w-0 overflow-hidden'
      )}
      aria-label="نوار کناری"
    >
      {/* Decorative dark-mode background (no lines) */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 hidden bg-[radial-gradient(700px_340px_at_110%_-10%,rgba(212,175,55,0.18),transparent_60%),radial-gradient(600px_300px_at_-10%_110%,rgba(36,99,235,0.18),transparent_60%)] dark:block" />
      </div>
      <nav className="relative z-10 flex flex-col gap-1.5 p-4">
        {links.map((l: any, idx: number) => {
          if (l.type === 'section') {
            return (
              <div
                key={`sec-${idx}`}
                className="mb-1 mt-3 px-2 text-[11px] font-semibold text-muted-foreground/80 dark:text-white/60"
              >
                {l.label}
              </div>
            )
          }
          const active = isActive(l.href as string)
          const Icon = (l as any).icon as React.ComponentType<any> | undefined

          return (
            <Link
              key={l.href}
              href={l.href!}
              prefetch
              onMouseEnter={() => handlePrefetch(l.href)}
              className={cn(
                'group relative flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-all duration-200 active:scale-[0.98]',
                'before:absolute before:inset-y-1.5 before:right-0 before:w-1 before:rounded-l before:transition-all before:duration-200',
                active
                  ? 'border border-amber-200/50 bg-gradient-to-l from-amber-50 to-amber-100/50 text-amber-700 shadow-sm before:bg-amber-500 before:opacity-100 dark:border-amber-500/30 dark:from-amber-500/15 dark:to-amber-500/5 dark:text-amber-300 dark:before:bg-amber-400'
                  : 'text-foreground before:bg-amber-400 before:opacity-0 hover:bg-amber-50/80 hover:text-amber-700 hover:before:opacity-50 dark:text-slate-200 dark:hover:bg-amber-500/10 dark:hover:text-amber-300'
              )}
              aria-current={active ? 'page' : undefined}
            >
              {Icon && (
                <MemoizedIcon
                  Icon={Icon}
                  className={cn(
                    'size-4 shrink-0',
                    active
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-muted-foreground group-hover:text-amber-600 dark:text-slate-300 dark:group-hover:text-amber-300'
                  )}
                />
              )}
              <span className="truncate">{l.label}</span>
            </Link>
          )
        })}
        <button
          onClick={() => signOut({ callbackUrl: '/' })}
          className="mt-2 inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-white/10"
        >
          <LogOut className="size-4" />
          <span>خروج</span>
        </button>
      </nav>
    </aside>
  )
})
