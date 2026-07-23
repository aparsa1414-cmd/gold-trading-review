'use client'
import * as React from 'react'
import Link from 'next/link'
import { Menu, Bell, User2, SunMedium, Moon, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import type { Session } from 'next-auth'
import { useThemeValue, useThemeActions } from '@/contexts/theme-provider'
import { AdminNotificationsDropdown } from '@/components/admin/admin-notifications-dropdown'
import { UnifiedNotificationsDropdown } from '@/components/notifications/unified-notifications-dropdown'
import { useSettings } from './settings-provider'

export const Header = React.memo(function Header({
  onToggleSidebar,
  session,
  sessionStatus
}: {
  onToggleSidebar?: () => void
  session?: Session | null
  sessionStatus?: 'authenticated' | 'unauthenticated' | 'loading'
}) {
  // ✅ OPTIMIZED: Use settings from context (fetched once at root layout level)
  // This eliminates redundant /api/settings calls on every page load
  const settings = useSettings()

  // Session passed as prop to prevent duplicate useSession() calls
  const displayName = (session?.user as any)?.name as string | undefined
  // ✅ OPTIMIZED: Use separate hooks to prevent unnecessary re-renders
  const theme = useThemeValue()
  const { setTheme } = useThemeActions()
  const [cmdOpen, setCmdOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const onAdminRoute =
    typeof pathname === 'string' && pathname.startsWith('/admin')
  const isHome = pathname === '/'

  const isAuthenticated = sessionStatus === 'authenticated' && !!session?.user
  const role = (session?.user as any)?.role
  const isAdminUser = role === 'ADMIN' || role === 'SUPER_ADMIN'
  const isCustomerUser = isAuthenticated && !isAdminUser

  // Derive branding from settings context instead of fetching
  const branding = React.useMemo(() => {
    if (!settings) return null
    const publicName =
      settings.publicSiteName ??
      settings.siteNameFa ??
      settings.siteName ??
      'سامانه معاملات طلا'
    const internalName = settings.internalSiteName ?? publicName

    return {
      name: onAdminRoute ? internalName : publicName,
      logo: settings.logoUrl,
      headerLogo: settings.headerLogoUrl
    }
  }, [settings, onAdminRoute])
  // Minimal header for home route: logo (top-right in RTL), theme toggle, and login icon only
  if (isHome) {
    return (
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/90 shadow-sm backdrop-blur-xl supports-[backdrop-filter]:bg-white/80 dark:border-amber-500/10 dark:bg-[#0b1f3f]/90 dark:text-white">
        <div className="container flex h-16 items-center justify-between gap-4">
          {/* Logo - appears on RIGHT in RTL mode (first in DOM with dir="rtl") */}
          <Link
            href={onAdminRoute ? '/admin' : '/'}
            className="group flex items-center gap-3 text-sm font-bold"
          >
            {branding?.headerLogo ? (
              <div className="relative">
                <img
                  src={branding.headerLogo}
                  alt="لوگو"
                  className="h-8 w-auto transition-transform group-hover:scale-105"
                  width={128}
                  height={32}
                  style={{ aspectRatio: 'auto' }}
                />
              </div>
            ) : branding?.logo ? (
              <div className="relative">
                <img
                  src={branding.logo}
                  alt="لوگو"
                  className="h-8 w-auto transition-transform group-hover:scale-105"
                  width={128}
                  height={32}
                  style={{ aspectRatio: 'auto' }}
                />
              </div>
            ) : (
              <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500 to-amber-600 text-sm font-bold text-white shadow-lg shadow-amber-500/30">
                ط
              </div>
            )}
            <span className="font-bold tracking-tight text-slate-800 dark:text-white">
              {branding?.name ?? 'سامانه معاملات طلا'}
            </span>
          </Link>
          {/* Actions - appears on LEFT in RTL mode (natural RTL flow) */}
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label="تغییر حالت تیره/روشن"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="rounded-xl hover:bg-slate-100 dark:hover:bg-amber-500/10 dark:hover:text-amber-300"
            >
              {theme === 'dark' ? (
                <SunMedium className="size-5 text-amber-400" />
              ) : (
                <Moon className="size-5" />
              )}
            </Button>
            <Link href="/auth/signin" aria-label="ورود به حساب کاربری">
              <Button variant="default" size="sm" className="gap-2 rounded-xl">
                <User2 className="size-4" />
                <span>ورود</span>
              </Button>
            </Link>
          </div>
        </div>
      </header>
    )
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/90 shadow-sm backdrop-blur-xl supports-[backdrop-filter]:bg-white/85 dark:border-amber-500/10 dark:bg-[#0b1f3f]/90 dark:text-white">
      <div className="container flex h-16 items-center justify-between gap-4">
        {/* Brand/Logo - appears on RIGHT in RTL mode (first in DOM with dir="rtl") */}
        <div className="flex flex-shrink-0 items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            aria-label="باز و بستن منوی کناری"
            onClick={onToggleSidebar}
            className="hidden rounded-xl hover:bg-slate-100 dark:hover:bg-amber-500/10 dark:hover:text-amber-300 md:inline-flex"
          >
            <Menu className="size-5" />
          </Button>
          <Link
            href="/"
            className="group flex items-center gap-3 text-sm font-bold"
          >
            {branding?.headerLogo ? (
              <img
                src={branding.headerLogo}
                alt="لوگو"
                className="h-8 w-auto transition-transform group-hover:scale-105"
                width={128}
                height={32}
                style={{ aspectRatio: 'auto' }}
              />
            ) : branding?.logo ? (
              <img
                src={branding.logo}
                alt="لوگو"
                className="h-8 w-auto transition-transform group-hover:scale-105"
                width={128}
                height={32}
                style={{ aspectRatio: 'auto' }}
              />
            ) : (
              <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500 to-amber-600 text-sm font-bold text-white shadow-lg shadow-amber-500/30">
                ط
              </div>
            )}
            <span className="hidden font-bold tracking-tight text-slate-800 dark:text-white sm:inline">
              {branding?.name ?? 'سامانه معاملات طلا'}
            </span>
          </Link>
        </div>
        {/* Actions - appears on LEFT in RTL mode (natural RTL flow) */}
        <div className="flex flex-shrink-0 items-center gap-1 sm:gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            aria-label="تغییر حالت تیره/روشن"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="rounded-xl hover:bg-slate-100 dark:hover:bg-amber-500/10 dark:hover:text-amber-300"
          >
            {theme === 'dark' ? (
              <SunMedium className="size-5 text-amber-400" />
            ) : (
              <Moon className="size-5" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="جستجوی سریع (Ctrl+K)"
            onClick={() => setCmdOpen(true)}
            className="rounded-xl hover:bg-slate-100 dark:hover:bg-amber-500/10 dark:hover:text-amber-300"
          >
            <Search className="size-5" />
          </Button>
          {onAdminRoute ? (
            isAdminUser ? <AdminNotificationsDropdown /> : null
          ) : isCustomerUser ? (
            <UnifiedNotificationsDropdown />
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label="حساب کاربری"
                className="flex items-center gap-1.5 px-2 dark:hover:bg-amber-500/10 dark:hover:text-amber-300 sm:gap-2 sm:px-3"
              >
                <User2 className="size-4 sm:size-5" />
                {displayName && (
                  <span className="xs:inline hidden max-w-[6rem] truncate text-[11px] sm:max-w-[12rem] sm:text-xs">
                    {displayName}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {!onAdminRoute ? (
                <>
                  <DropdownMenuItem asChild>
                    <a href="/transactions" className="w-full">
                      دریافت صورتحساب
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a href="/auth/recover" className="w-full">
                      تغییر رمز عبور
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={async () => {
                      const { signOut } = await import('next-auth/react')
                      await signOut({ callbackUrl: '/auth/signin' })
                    }}
                  >
                    خروج
                  </DropdownMenuItem>
                </>
              ) : (
                <>
                  <DropdownMenuItem asChild>
                    <a href="/admin/settings" className="w-full">
                      تنظیمات
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={async () => {
                      const { signOut } = await import('next-auth/react')
                      await signOut({ callbackUrl: '/auth/admin' })
                    }}
                  >
                    خروج
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <Dialog open={cmdOpen} onOpenChange={setCmdOpen}>
        <DialogContent className="p-0 sm:max-w-[600px]">
          <DialogHeader className="sr-only">
            <DialogTitle>جستجوی سریع</DialogTitle>
          </DialogHeader>
          <Command>
            <CommandInput
              placeholder="جستجو صفحات و عملیات (Ctrl+K)"
              autoFocus
            />
            <CommandList>
              <CommandEmpty>یافت نشد</CommandEmpty>
              {onAdminRoute && (
                <CommandGroup heading="صفحات">
                  <CommandItem
                    value="admin-dashboard"
                    onSelect={(value) => {
                      try {
                        setCmdOpen(false)
                        router.push('/admin')
                      } catch (error) {
                        console.error(
                          'Navigation error:',
                          error instanceof Error ? error.message : String(error)
                        )
                      }
                    }}
                  >
                    داشبورد مدیریت
                  </CommandItem>
                  <CommandItem
                    value="admin-transactions"
                    onSelect={(value) => {
                      try {
                        setCmdOpen(false)
                        router.push('/admin/transactions')
                      } catch (error) {
                        console.error(
                          'Navigation error:',
                          error instanceof Error ? error.message : String(error)
                        )
                      }
                    }}
                  >
                    تراکنش‌ها
                  </CommandItem>
                  <CommandItem
                    value="admin-pricing"
                    onSelect={(value) => {
                      try {
                        setCmdOpen(false)
                        router.push('/admin/pricing')
                      } catch (error) {
                        console.error(
                          'Navigation error:',
                          error instanceof Error ? error.message : String(error)
                        )
                      }
                    }}
                  >
                    قیمت‌گذاری
                  </CommandItem>
                  <CommandItem
                    value="admin-settings-sms"
                    onSelect={(value) => {
                      try {
                        setCmdOpen(false)
                        router.push('/admin/settings/sms')
                      } catch (error) {
                        console.error(
                          'Navigation error:',
                          error instanceof Error ? error.message : String(error)
                        )
                      }
                    }}
                  >
                    تنظیمات پیامک
                  </CommandItem>
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </header>
  )
})
