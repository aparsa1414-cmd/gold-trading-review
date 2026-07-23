import Link from 'next/link'
import { Heart, Shield, FileText, Info } from 'lucide-react'

export function Footer() {
  return (
    <footer className="border-t bg-gradient-to-b from-white to-slate-50 dark:border-amber-500/10 dark:from-[#0b1f3f] dark:to-[#0a1a35]">
      <div className="container px-4 py-6" suppressHydrationWarning>
        {/* Desktop layout */}
        <div className="hidden md:flex md:items-center md:justify-between">
          {/* Copyright */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>© {new Date().getFullYear()}</span>
            <span className="font-medium text-amber-600 dark:text-amber-400">
              سامانه معاملات طلا
            </span>
            <span className="flex items-center gap-1">
              ساخته شده با{' '}
              <Heart className="size-3.5 animate-pulse fill-rose-500 text-rose-500" />
            </span>
          </div>

          {/* Navigation */}
          <nav className="flex items-center gap-6">
            <Link
              href="/about"
              className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-amber-600 dark:hover:text-amber-400"
            >
              <Info className="size-4" />
              <span>درباره ما</span>
            </Link>
            <Link
              href="/terms"
              className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-amber-600 dark:hover:text-amber-400"
            >
              <FileText className="size-4" />
              <span>قوانین</span>
            </Link>
            <Link
              href="/privacy"
              className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-amber-600 dark:hover:text-amber-400"
            >
              <Shield className="size-4" />
              <span>حریم خصوصی</span>
            </Link>
          </nav>
        </div>

        {/* Mobile layout - simplified and above mobile nav */}
        <div className="flex flex-col items-center gap-3 pb-16 text-center md:hidden">
          {/* Navigation links */}
          <nav className="flex items-center justify-center gap-4">
            <Link
              href="/about"
              className="flex min-h-[44px] min-w-[44px] items-center gap-1 p-2 text-xs text-muted-foreground transition-colors hover:text-amber-600 dark:hover:text-amber-400"
            >
              <Info className="size-3.5" />
              <span>درباره ما</span>
            </Link>
            <span className="text-muted-foreground/30">|</span>
            <Link
              href="/terms"
              className="flex min-h-[44px] min-w-[44px] items-center gap-1 p-2 text-xs text-muted-foreground transition-colors hover:text-amber-600 dark:hover:text-amber-400"
            >
              <FileText className="size-3.5" />
              <span>قوانین</span>
            </Link>
            <span className="text-muted-foreground/30">|</span>
            <Link
              href="/privacy"
              className="flex min-h-[44px] min-w-[44px] items-center gap-1 p-2 text-xs text-muted-foreground transition-colors hover:text-amber-600 dark:hover:text-amber-400"
            >
              <Shield className="size-3.5" />
              <span>حریم خصوصی</span>
            </Link>
          </nav>

          {/* Copyright */}
          <div className="text-xs text-muted-foreground/80">
            © {new Date().getFullYear()}{' '}
            <span className="text-amber-600 dark:text-amber-400">
              سامانه معاملات طلا
            </span>
          </div>
        </div>
      </div>
    </footer>
  )
}
