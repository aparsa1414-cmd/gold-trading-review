'use client'
import Link from 'next/link'
import * as React from 'react'
import { useSession } from 'next-auth/react'

export default function FundsPage() {
  const [pending, setPending] = React.useState<{
    deposits: any[]
    withdrawals: any[]
  }>({ deposits: [], withdrawals: [] })
  const [fetchError, setFetchError] = React.useState(false)
  // Session is shared via SessionProvider context - no duplicate fetch
  const { status } = useSession()

  // ✅ FIXED: Guard to prevent duplicate /api/pending fetches
  const hasFetchedRef = React.useRef(false)

  React.useEffect(() => {
    if (hasFetchedRef.current) return

    let alive = true

    if (status !== 'authenticated') {
      return () => {
        alive = false
      }
    }

    hasFetchedRef.current = true

    const load = async () => {
      const r = await fetch(`/api/pending?_refresh=1&_t=${Date.now()}`, { cache: 'no-store' })
      const j = await r.json().catch(() => ({ ok: false }))
      if (!alive) return
      if (j.ok) {
        const payload = j.data ?? j
        setPending({
          deposits: payload.deposits ?? [],
          withdrawals: payload.withdrawals ?? []
        })
        setFetchError(false)
      } else {
        setFetchError(true)
      }
    }
    load()

    return () => {
      alive = false
    }
  }, [status])
  return (
    <main className="space-y-8">
      <h1 className="gradient-text heading-gold text-3xl font-bold">
        واریز و برداشت
      </h1>
      <section className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-lg border p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="heading-gold text-lg font-semibold">واریز</div>
          <div className="grid gap-2 md:grid-cols-2">
            <Link
              href="/deposit"
              className="group rounded-md border p-3 transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:bg-amber-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 dark:border-slate-700 dark:hover:border-amber-500/40 dark:hover:bg-amber-900/20 dark:hover:text-amber-200"
            >
              <div className="font-medium group-hover:text-amber-800 dark:text-white dark:group-hover:text-amber-200">
                ثبت فیش واریز شده
              </div>
              <div className="text-xs text-muted-foreground group-hover:text-amber-700 dark:group-hover:text-amber-300">
                ارسال رسید واریز
              </div>
            </Link>
            <Link
              href="/deposit"
              className="group rounded-md border p-3 transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:bg-amber-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 dark:border-slate-700 dark:hover:border-amber-500/40 dark:hover:bg-amber-900/20 dark:hover:text-amber-200"
            >
              <div className="font-medium group-hover:text-amber-800 dark:text-white dark:group-hover:text-amber-200">
                واریزهای در انتظار تایید
              </div>
              <div className="text-xs text-muted-foreground group-hover:text-amber-700 dark:group-hover:text-amber-300">
                {fetchError ? 'خطا در دریافت اطلاعات' : `${pending.deposits.length} مورد`}
              </div>
            </Link>
          </div>
          <Link
            href="/deposit"
            className="group block rounded-md border p-3 transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:bg-amber-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 dark:border-slate-700 dark:hover:border-amber-500/40 dark:hover:bg-amber-900/20 dark:hover:text-amber-200"
          >
            <div className="font-medium group-hover:text-amber-800 dark:text-white dark:group-hover:text-amber-200">
              آرشیو فیش‌ها
            </div>
            <div className="text-xs text-muted-foreground group-hover:text-amber-700 dark:group-hover:text-amber-300">
              مشاهده سوابق واریز
            </div>
          </Link>
        </div>

        <div className="space-y-3 rounded-lg border p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="heading-gold text-lg font-semibold">برداشت</div>
          <div className="grid gap-2 md:grid-cols-2">
            <Link
              href="/withdraw"
              className="group rounded-md border p-3 transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:bg-amber-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 dark:border-slate-700 dark:hover:border-amber-500/40 dark:hover:bg-amber-900/20 dark:hover:text-amber-200"
            >
              <div className="font-medium group-hover:text-amber-800 dark:text-white dark:group-hover:text-amber-200">
                درخواست برداشت وجه
              </div>
              <div className="text-xs text-muted-foreground group-hover:text-amber-700 dark:group-hover:text-amber-300">
                ارسال درخواست و تایید OTP
              </div>
            </Link>
            <Link
              href="/withdraw"
              className="group rounded-md border p-3 transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:bg-amber-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 dark:border-slate-700 dark:hover:border-amber-500/40 dark:hover:bg-amber-900/20 dark:hover:text-amber-200"
            >
              <div className="font-medium group-hover:text-amber-800 dark:text-white dark:group-hover:text-amber-200">
                درخواست‌های در انتظار
              </div>
              <div className="text-xs text-muted-foreground group-hover:text-amber-700 dark:group-hover:text-amber-300">
                {fetchError ? 'خطا در دریافت اطلاعات' : `${pending.withdrawals.length} مورد`}
              </div>
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
