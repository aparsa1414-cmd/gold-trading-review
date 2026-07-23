'use client'

// NOTE: This component is rendered from client-only dashboards via dynamic import.
// It must remain a Client Component to avoid Next.js 15 webpack runtime errors
// (e.g. "Cannot read properties of undefined (reading 'call')") that can happen
// when a Server Component is imported into a Client Component.
import { BalanceCard } from '@/components/data/balance-card'
import type { DebtCalculationMode } from '@/lib/finance'

export interface OverviewProps {
  cash: number
  debt?: number
  debtMode?: DebtCalculationMode
  total: number
}

export function Overview({ cash, debt, debtMode, total }: OverviewProps) {
  // ✅ UX IMPROVEMENT:
  // اگر بدهی واقعی وجود نداشته باشد، کارت اصلی باید «موجودی نقدی» را نشان دهد،
  // نه «بدهی نقدی صفر تومان». بنابراین:
  // - در حالت FROZEN_SUM فقط وقتی بدهی > 0 است، بدهی را نشان می‌دهیم.
  // - در حالت MARK_TO_MARKET اگر debt > 0 باشد، آن را به‌عنوان ارزش بازار موجودی طلا نمایش می‌دهیم.
  // - در بقیه حالت‌ها، موجودی نقدی نمایش داده می‌شود.

  const hasPositiveDebt = typeof debt === 'number' && debt > 0

  let displayAmount: number
  let displayTitle: string

  if (hasPositiveDebt && debtMode === 'MARK_TO_MARKET') {
    displayAmount = debt!
    displayTitle = 'ارزش بازار موجودی طلا (تومان)'
  } else if (hasPositiveDebt && debtMode !== 'MARK_TO_MARKET') {
    displayAmount = debt!
    displayTitle = 'بدهی نقدی (تومان)'
  } else {
    // هیچ بدهی مؤثری وجود ندارد → «موجودی نقدی»
    displayAmount = cash
    displayTitle = 'موجودی نقدی (تومان)'
  }

  // محاسبه سهم تقریبی نقد و طلا برای نمایش تصویری ساده (donut)
  // total از DashboardBalanceData می‌آید و بر حسب ریال است.
  const totalToman = total > 0 ? Math.floor(total / 10) : 0
  let goldToman = 0
  if (totalToman > cash) {
    goldToman = totalToman - cash
  }
  const cashForChart = cash > 0 ? cash : 0
  const chartSum = Math.max(cashForChart + goldToman, 1)
  const cashPercent = Math.round((cashForChart / chartSum) * 100)
  const goldPercent = 100 - cashPercent

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
      <BalanceCard title={displayTitle} amount={displayAmount} />

      <div className="hover-golden rounded-lg border p-3 dark:border-[#5b4a1a] dark:bg-[#0e203f] sm:col-span-1 sm:p-4">
        <div className="heading-gold text-sm">اقدامات سریع</div>
        <div className="mt-2 flex flex-wrap gap-2">
          <a
            href="/deposit"
            className="link-golden min-w-[80px] flex-1 rounded-lg border-2 border-amber-600/40 px-3 py-1.5 text-center text-xs text-amber-400/90 shadow-sm transition hover:-translate-y-0.5 hover:bg-amber-600/10 hover:shadow-md sm:text-sm"
          >
            واریز
          </a>
          <a
            href="/withdraw"
            className="link-golden min-w-[80px] flex-1 rounded-lg border-2 border-emerald-600/40 px-3 py-1.5 text-center text-xs text-emerald-400/90 shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-600/10 hover:shadow-md sm:text-sm"
          >
            برداشت
          </a>
          <a
            href="/trade"
            className="link-golden min-w-[80px] flex-1 rounded-lg border-2 border-sky-600/40 px-3 py-1.5 text-center text-xs text-sky-400/90 shadow-sm transition hover:-translate-y-0.5 hover:bg-sky-600/10 hover:shadow-md sm:text-sm"
          >
            معامله
          </a>
        </div>
      </div>

      <div className="hover-golden flex items-center gap-4 rounded-lg border p-3 dark:border-[#5b4a1a] dark:bg-[#0e203f] sm:p-4">
        <div className="flex-shrink-0">
          <div
            className="relative h-20 w-20 rounded-full sm:h-24 sm:w-24"
            style={{
              // نقد: آبی تیره، طلا: طلایی روشن → کنتراست واضح‌تر
              background: `conic-gradient(#0ea5e9 0 ${cashPercent}%, #fbbf24 ${cashPercent}% 100%)`
            }}
          >
            <div className="absolute inset-3 flex items-center justify-center rounded-full bg-background text-[10px] font-semibold sm:inset-4 sm:text-xs">
              {cashPercent.toLocaleString('fa-IR')}٪ نقد
            </div>
          </div>
        </div>
        <div className="flex-1 space-y-1 text-[11px] sm:text-xs">
          <div className="font-semibold text-foreground">
            ترکیب تقریبی دارایی
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-sky-500" />
              نقد (تومان)
            </span>
            <span>{cashPercent.toLocaleString('fa-IR')}٪</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              طلا (تقریبی)
            </span>
            <span>{goldPercent.toLocaleString('fa-IR')}٪</span>
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground sm:text-[11px]">
            این نمودار فقط برای درک سریع نسبت دارایی نقدی به طلای شماست و مقادیر
            را به‌صورت تقریبی نمایش می‌دهد.
          </p>
        </div>
      </div>
    </div>
  )
}
