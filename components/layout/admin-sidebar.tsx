'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import {
  LayoutDashboard,
  Users,
  BarChart3,
  ShieldAlert,
  ReceiptText,
  Scale,
  Package,
  BadgePercent,
  Settings,
  MessageSquare,
  LogOut,
  ClipboardList,
  FileText,
  Activity,
  HardDrive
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

export const AdminSidebar = React.memo(function AdminSidebar({
  open
}: {
  open: boolean
}) {
  const pathname = usePathname()
  const router = useRouter()

  // ✅ FIXED: Prefetch frequently used admin pages on mount
  React.useEffect(() => {
    // Prefetch most commonly used admin pages
    router.prefetch('/admin')
    router.prefetch('/admin/requests')
    router.prefetch('/admin/customers')
    router.prefetch('/admin/transactions')
    router.prefetch('/admin/products')
  }, [router])

  const links = React.useMemo(
    () =>
      [
        { label: 'مدیریت', type: 'section' },
        { href: '/admin', label: 'داشبورد مدیریت', icon: LayoutDashboard },
        {
          href: '/admin/requests',
          label: 'درخواست‌های مشتریان',
          icon: ClipboardList
        },
        { href: '/admin/customers', label: 'مدیریت مشتریان', icon: Users },
        { href: '/admin/activity', label: 'فعالیت‌های سیستم', icon: Activity },
        { href: '/admin/analytics', label: 'آنالیتیکس', icon: BarChart3 },
        { href: '/admin/fraud', label: 'تقلب', icon: ShieldAlert },
        { label: 'مالی', type: 'section' },
        {
          href: '/admin/transactions',
          label: 'مدیریت تراکنش‌ها',
          icon: ReceiptText
        },
        {
          href: '/admin/reconciliation',
          label: 'تسویه/بستن دوره',
          icon: Scale
        },
        { label: 'محصولات و قیمت‌گذاری', type: 'section' },
        { href: '/admin/products', label: 'کالاها', icon: Package },
        { href: '/admin/pricing', label: 'قیمت‌گذاری', icon: BadgePercent },
        { href: '/admin/inventory', label: 'موجودی مشتریان', icon: Package },
        {
          href: '/admin/descriptions',
          label: 'توضیحات کالاها',
          icon: FileText
        },
        { label: 'تنظیمات', type: 'section' },
        { href: '/admin/backups', label: 'مدیریت بک‌آپ', icon: HardDrive },
        { href: '/admin/settings', label: 'تنظیمات پلتفرم', icon: Settings },
        {
          href: '/admin/settings/sms',
          label: 'تنظیمات پیامک',
          icon: MessageSquare
        }
      ] as Array<any>,
    []
  )

  const isActive = React.useCallback(
    (href: string) => {
      if (typeof pathname !== 'string') return false
      if (href === '/admin') return pathname === '/admin'
      return pathname === href || pathname.startsWith(href + '/')
    },
    [pathname]
  )

  const handlePrefetch = React.useCallback(
    (href?: string) => {
      if (href) {
        router.prefetch(href)
      }
    },
    [router]
  )

  return (
    <aside
      className={cn(
        'relative overflow-hidden overflow-y-auto border-l shadow-xl transition-[width] duration-300 ease-in-out md:sticky md:top-16 md:h-[calc(100vh-4rem)]',
        // Light mode: clean white with subtle gradient
        'border-slate-200/80 bg-gradient-to-b from-white via-white to-slate-50/80 text-foreground backdrop-blur-xl',
        // Dark mode: deep glass with brand tint and golden accent
        'dark:border-amber-500/20 dark:bg-gradient-to-b dark:from-[#0b1f3f]/95 dark:via-[#0b1f3f]/90 dark:to-[#0a1a35]/95 dark:text-white dark:backdrop-blur-xl',
        open ? 'w-64' : 'w-0 overflow-hidden'
      )}
      aria-label="نوار کناری مدیریت"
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
                'group relative flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-all before:absolute before:inset-y-2 before:right-0 before:w-1 before:rounded-l before:bg-amber-500 before:opacity-0 before:transition-opacity active:scale-95',
                active
                  ? 'bg-amber-50 text-amber-700 shadow-sm ring-1 ring-amber-300/50 before:opacity-100 dark:bg-amber-500/10 dark:text-amber-300'
                  : 'text-foreground hover:bg-amber-50 hover:text-amber-700 dark:text-slate-200 dark:hover:bg-amber-500/10 dark:hover:text-amber-300'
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
          onClick={() => signOut({ callbackUrl: '/auth/admin' })}
          className="mt-2 inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-white/10"
        >
          <LogOut className="size-4" />
          <span>خروج</span>
        </button>
      </nav>
    </aside>
  )
})
