'use client'
import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import type { Session } from 'next-auth'
import { JalaliDateInput } from '@/components/form/jalali-date-input'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { toPersianDigits } from '@/lib/persian'
import {
  formatCurrencyToman,
  rialToToman,
  formatWeightGram
} from '@/lib/format'
import { AccountBalance } from '@/components/dashboard/account-balance'

interface TransactionsClientProps {
  initialRows: any[]
  initialOpening: { financial: number; weight: number }
  initialUser: {
    id: string
    name?: string | null
    phone?: string | null
  } | null
  session?: Session | null
  sessionStatus?: 'authenticated' | 'unauthenticated' | 'loading'
}

export function TransactionsClient({
  initialRows: initialRowsProp,
  initialOpening: initialOpeningProp,
  initialUser: initialUserProp,
  session,
  sessionStatus
}: TransactionsClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  // Session passed as prop to prevent duplicate useSession() calls - single session source architecture
  const [rows, setRows] = React.useState(initialRowsProp)
  const [opening, setOpening] = React.useState(initialOpeningProp)
  const [user, setUser] = React.useState(initialUserProp)
  const [type, setType] = React.useState(() => searchParams?.get('type') || '')
  const [from, setFrom] = React.useState(() => searchParams?.get('from') || '')
  const [to, setTo] = React.useState(() => searchParams?.get('to') || '')
  const [activeTab, setActiveTab] = React.useState<
    'invoice' | 'transactions' | 'summary'
  >('invoice')
  const [expandedId, setExpandedId] = React.useState<string | null>(null)

  // ✅ FIXED: Memoize load function with stable dependencies
  const load = React.useCallback(async () => {
    const params = new URLSearchParams()
    if (type) params.set('type', type)
    if (from) params.set('from', from)
    if (to) params.set('to', to)

    try {
      const res = await fetch('/api/transactions?' + params.toString(), {
        cache: 'no-store'
      })
      const text = await res.text()
      let j: any = {}
      try {
        j = text ? JSON.parse(text) : {}
      } catch {
        j = {}
      }
      setRows(Array.isArray(j.items) ? j.items : [])
      setOpening(j.opening || { financial: 0, weight: 0 })
      setUser(j.user || null)

      // Update URL without reload
      const newUrl = params.toString()
        ? `/transactions?${params.toString()}`
        : '/transactions'
      router.replace(newUrl, { scroll: false })
    } catch (error) {
      console.error('Failed to load transactions:', error)
      setRows([])
      setOpening({ financial: 0, weight: 0 })
      setUser(null)
    }
  }, [type, from, to, router])

  // ✅ FIXED: Use ref to track previous filter values and prevent unnecessary re-fetches
  const prevFiltersRef = React.useRef({ type, from, to })
  const isInitialMountRef = React.useRef(true)

  React.useEffect(() => {
    // Skip on initial mount - use initial props from server
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false
      prevFiltersRef.current = { type, from, to }
      return
    }

    // Only reload if filters actually changed
    const filtersChanged =
      prevFiltersRef.current.type !== type ||
      prevFiltersRef.current.from !== from ||
      prevFiltersRef.current.to !== to

    if (filtersChanged) {
      prevFiltersRef.current = { type, from, to }
      load()
    }
  }, [type, from, to, load])

  const exportAs = async (fmt: 'csv' | 'xlsx' | 'pdf') => {
    const res = await fetch('/api/transactions/export?format=' + fmt)
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `transactions.${fmt}`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Running totals calculation
  let runningWeight = opening?.weight ?? 0
  let runningFinancial = opening?.financial ?? 0
  const hasTransactions = Array.isArray(rows) && rows.length > 0

  // خلاصه مالی بر اساس ردیف‌های فعلی (برای تب «خلاصه حساب»)
  const summaryStats = React.useMemo(() => {
    const openingFinancial = opening?.financial ?? 0
    let financial = openingFinancial
    let depositSum = 0
    let withdrawalSum = 0
    let tradeBuySum = 0
    let tradeSellSum = 0
    let tradeBuyCount = 0
    let tradeSellCount = 0

    if (!Array.isArray(rows) || rows.length === 0) {
      return {
        openingFinancial,
        closingFinancial: openingFinancial,
        depositSum,
        withdrawalSum,
        tradeBuySum,
        tradeSellSum,
        tradeBuyCount,
        tradeSellCount
      }
    }

    for (const r of rows) {
      const amt = Number(r.amount)
      if (r.type === 'DEPOSIT') {
        financial += amt
        depositSum += amt
      } else if (r.type === 'WITHDRAWAL') {
        financial -= amt
        withdrawalSum += amt
      } else if (r.type === 'TRADE' && r.trade) {
        const tradeAmount = Number(r.trade.price) * Number(r.trade.quantity)
        if (r.trade.side === 'BUY') {
          financial -= tradeAmount
          tradeBuySum += tradeAmount
          tradeBuyCount += 1
        } else {
          financial += tradeAmount
          tradeSellSum += tradeAmount
          tradeSellCount += 1
        }
      }
    }

    return {
      openingFinancial,
      closingFinancial: financial,
      depositSum,
      withdrawalSum,
      tradeBuySum,
      tradeSellSum,
      tradeBuyCount,
      tradeSellCount
    }
  }, [rows, opening])

  // کارت فیلترها (برای استفاده مجدد در تب «صورتحساب» و تب «تراکنش‌ها»)
  const FiltersCard = (
    <Card className="mt-3 space-y-3 p-3 dark:border-amber-500/20 md:mt-4 md:p-4">
      <div className="mb-1 text-xs font-medium text-muted-foreground md:text-sm">
        فیلتر تراکنش‌ها
      </div>
      {/* فیلترهای سریع */}
      <div className="flex flex-wrap gap-2 text-[11px] md:text-xs">
        <span className="text-muted-foreground">فیلتر سریع:</span>
        <button
          type="button"
          onClick={() => {
            setType('')
            setFrom('')
            setTo('')
          }}
          className="rounded-full border px-2 py-1 text-xs hover:bg-amber-50 dark:hover:bg-amber-900/30"
        >
          همه
        </button>
        <button
          type="button"
          onClick={() => {
            const now = new Date()
            const start = new Date(
              now.getFullYear(),
              now.getMonth(),
              now.getDate()
            )
            const end = new Date(
              now.getFullYear(),
              now.getMonth(),
              now.getDate(),
              23,
              59,
              59,
              999
            )
            setFrom(start.toISOString())
            setTo(end.toISOString())
          }}
          className="rounded-full border px-2 py-1 text-xs hover:bg-amber-50 dark:hover:bg-amber-900/30"
        >
          امروز
        </button>
        <button
          type="button"
          onClick={() => {
            const now = new Date()
            const end = now
            const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
            setFrom(start.toISOString())
            setTo(end.toISOString())
          }}
          className="rounded-full border px-2 py-1 text-xs hover:bg-amber-50 dark:hover:bg-amber-900/30"
        >
          ۷ روز اخیر
        </button>
        <button
          type="button"
          onClick={() => {
            const now = new Date()
            const end = now
            const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
            setFrom(start.toISOString())
            setTo(end.toISOString())
          }}
          className="rounded-full border px-2 py-1 text-xs hover:bg-amber-50 dark:hover:bg-amber-900/30"
        >
          ۳۰ روز اخیر
        </button>
        <button
          type="button"
          onClick={() => setType('DEPOSIT')}
          className="rounded-full border px-2 py-1 text-xs hover:bg-amber-50 dark:hover:bg-amber-900/30"
        >
          فقط واریزها
        </button>
        <button
          type="button"
          onClick={() => setType('WITHDRAWAL')}
          className="rounded-full border px-2 py-1 text-xs hover:bg-amber-50 dark:hover:bg-amber-900/30"
        >
          فقط برداشت‌ها
        </button>
        <button
          type="button"
          onClick={() => setType('TRADE')}
          className="rounded-full border px-2 py-1 text-xs hover:bg-amber-50 dark:hover:bg-amber-900/30"
        >
          فقط معاملات
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
        <div className="space-y-1">
          <label className="text-[11px] text-muted-foreground md:text-xs">
            نوع سند
          </label>
          <select
            className="input-golden h-9 rounded-md border px-2 text-sm"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">همه انواع</option>
            <option value="DEPOSIT">واریز</option>
            <option value="WITHDRAWAL">برداشت</option>
            <option value="TRANSFER">حواله</option>
            <option value="TRADE">معامله</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] text-muted-foreground md:text-xs">
            از تاریخ
          </label>
          <JalaliDateInput value={from} onChange={(v) => setFrom(v)} />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] text-muted-foreground md:text-xs">
            تا تاریخ
          </label>
          <JalaliDateInput value={to} onChange={(v) => setTo(v)} />
        </div>
        <div className="flex items-end">
          <Button onClick={load} className="btn-golden-hover w-full">
            اعمال فیلتر
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 pt-1 sm:flex-row">
        <Button
          variant="outline"
          onClick={() => exportAs('xlsx')}
          className="btn-golden-hover"
        >
          خروجی Excel
        </Button>
        <Button
          variant="outline"
          onClick={() => exportAs('pdf')}
          className="btn-golden-hover"
        >
          خروجی PDF
        </Button>
      </div>
    </Card>
  )

  const displayName = user?.name || user?.phone || 'کاربر'

  return (
    <>
      <AccountBalance session={session} sessionStatus={sessionStatus} />
      <Card className="hover-golden p-3 dark:border-amber-500/20 md:p-4">
        <div className="text-sm text-xs font-semibold md:text-base md:text-sm">
          گزارش حساب {displayName}
        </div>
      </Card>

      {/* تب‌ها: صورتحساب / تراکنش‌ها / خلاصه حساب */}
      <div className="mt-3 flex items-center gap-2 border-b dark:border-amber-500/30 md:mt-4">
        <button
          type="button"
          onClick={() => setActiveTab('invoice')}
          className={`border-b-2 px-3 py-2 text-xs transition-colors md:text-sm ${
            activeTab === 'invoice'
              ? 'border-amber-500 text-amber-600 dark:text-amber-300'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          صورتحساب
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('transactions')}
          className={`border-b-2 px-3 py-2 text-xs transition-colors md:text-sm ${
            activeTab === 'transactions'
              ? 'border-amber-500 text-amber-600 dark:text-amber-300'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          تراکنش‌ها
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('summary')}
          className={`border-b-2 px-3 py-2 text-xs transition-colors md:text-sm ${
            activeTab === 'summary'
              ? 'border-amber-500 text-amber-600 dark:text-amber-300'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          خلاصه حساب
        </button>
      </div>

      {/* تب خلاصه حساب */}
      {activeTab === 'summary' && (
        <Card className="mt-3 p-3 dark:border-amber-500/20 md:mt-4 md:p-4">
          <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-2 md:gap-4 md:text-sm lg:grid-cols-3">
            <div className="space-y-1">
              <div className="font-semibold text-foreground">
                خلاصه نقدی در بازه انتخاب‌شده
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">مانده ابتدای بازه</span>
                <span>
                  {formatCurrencyToman(
                    rialToToman(summaryStats.openingFinancial)
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">مجموع واریزها</span>
                <span>
                  {formatCurrencyToman(rialToToman(summaryStats.depositSum))}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">مجموع برداشت‌ها</span>
                <span>
                  {formatCurrencyToman(rialToToman(summaryStats.withdrawalSum))}
                </span>
              </div>
              <div className="flex items-center justify-between font-semibold">
                <span>مانده انتهای بازه</span>
                <span>
                  {formatCurrencyToman(
                    rialToToman(summaryStats.closingFinancial)
                  )}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="font-semibold text-foreground">
                خلاصه معاملات طلا
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">تعداد خریدها</span>
                <span>
                  {summaryStats.tradeBuyCount.toLocaleString('fa-IR')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">مجموع مبلغ خرید</span>
                <span>
                  {formatCurrencyToman(rialToToman(summaryStats.tradeBuySum))}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">تعداد فروش‌ها</span>
                <span>
                  {summaryStats.tradeSellCount.toLocaleString('fa-IR')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">مجموع مبلغ فروش</span>
                <span>
                  {formatCurrencyToman(rialToToman(summaryStats.tradeSellSum))}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="font-semibold text-foreground">
                اطلاعات تکمیلی
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  تعداد کل تراکنش‌ها
                </span>
                <span>
                  {hasTransactions ? rows.length.toLocaleString('fa-IR') : '۰'}
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground md:text-xs">
                برای مشاهده ریز هر تراکنش (و ستون‌های بدهکار / بستانکار /
                ته‌حساب)، به تب{' '}
                <span className="font-semibold">«صورتحساب»</span> بروید.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* تب صورتحساب (دفتر حساب با مانده ابتدایی، بدهکار/بستانکار و ته‌حساب) */}
      {activeTab === 'invoice' && (
        <>
          {/* فیلترها (مشترک با تب تراکنش‌ها) */}
          {FiltersCard}

          {/* ✅ UX: راهنمای کوتاه برای خواندن جدول بدهکار/بستانکار */}
          <Card className="mt-3 p-3 text-[11px] text-muted-foreground dark:border-amber-500/20 md:mt-4 md:p-4 md:text-xs">
            <ul className="list-disc space-y-1 pr-4">
              <li>
                مقادیر مالی بر حسب <strong>تومان</strong> و مقادیر وزنی بر حسب{' '}
                <strong>گرم / واحد محصول</strong> نمایش داده می‌شوند.
              </li>
              <li>
                در ستون‌های «ته حساب مالی» اگر عدد با علامت منفی نمایش داده شود،
                به‌معنای <strong>بدهی شما</strong> است.
              </li>
              <li>
                ستون‌های «بدهکار» و «بستانکار» فقط این سند را نشان می‌دهند؛ ستون
                «ته حساب» وضعیت تجمیعی شما تا آن لحظه را نشان می‌دهد.
              </li>
            </ul>
          </Card>

          {/* حالت بدون تراکنش در بازه انتخابی */}
          {!hasTransactions && (
            <Card className="mt-3 p-6 text-center text-sm text-muted-foreground dark:border-amber-500/20 md:mt-4">
              <p>در بازه و فیلتر انتخاب‌شده، هیچ تراکنشی ثبت نشده است.</p>
              <p className="mt-1 text-xs">
                می‌توانید بازه تاریخ را بزرگ‌تر کنید یا نوع سند را روی «همه
                انواع» قرار دهید.
              </p>
            </Card>
          )}

          {hasTransactions && (
            <div className="mt-3 overflow-x-auto md:mt-4">
              <table className="table-responsive-golden min-w-full border text-xs">
                <thead className="bg-amber-50 dark:bg-amber-500/10">
                  <tr className="text-right">
                    <th className="border px-1 py-1 text-xs md:px-2 md:text-sm">
                      تاریخ
                    </th>
                    <th className="hidden border px-1 py-1 text-xs sm:table-cell md:px-2 md:text-sm">
                      شماره سند
                    </th>
                    <th className="border px-1 py-1 text-xs md:px-2 md:text-sm">
                      نوع سند
                    </th>
                    <th className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell">
                      بدهکار وزنی
                    </th>
                    <th className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell">
                      بستانکار وزنی
                    </th>
                    <th className="hidden border px-1 py-1 text-xs md:table-cell md:px-2 md:text-sm">
                      ته حساب وزنی
                    </th>
                    <th className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell">
                      بدهکار مالی
                    </th>
                    <th className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell">
                      بستانکار مالی
                    </th>
                    <th className="border px-1 py-1 text-xs md:px-2 md:text-sm">
                      ته حساب مالی
                    </th>
                    <th className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm xl:table-cell">
                      شرح
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* Opening row */}
                  <tr className="table-row-golden bg-muted/30">
                    <td className="border px-1 py-1 text-xs md:px-2 md:text-sm">
                      {from ? toPersianDigits(from) : '—'}
                    </td>
                    <td className="hidden border px-1 py-1 text-xs sm:table-cell md:px-2 md:text-sm">
                      ۰
                    </td>
                    <td className="border px-1 py-1 text-xs md:px-2 md:text-sm">
                      مانده از قبل
                    </td>
                    <td className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell"></td>
                    <td className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell"></td>
                    <td className="hidden border px-1 py-1 text-xs md:table-cell md:px-2 md:text-sm">
                      {formatWeightGram(opening?.weight ?? 0)}
                    </td>
                    <td className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell">
                      {(opening?.financial ?? 0) < 0
                        ? formatCurrencyToman(
                            rialToToman(Math.abs(opening?.financial ?? 0))
                          )
                        : ''}
                    </td>
                    <td className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell">
                      {(opening?.financial ?? 0) > 0
                        ? formatCurrencyToman(
                            rialToToman(opening?.financial ?? 0)
                          )
                        : ''}
                    </td>
                    <td className="border px-1 py-1 text-xs md:px-2 md:text-sm">
                      {(opening?.financial ?? 0) < 0
                        ? `‎−${formatCurrencyToman(
                            rialToToman(Math.abs(opening?.financial ?? 0))
                          )
                            .replace('تومان', '')
                            .trim()} تومان`
                        : formatCurrencyToman(
                            rialToToman(opening?.financial ?? 0)
                          )}
                    </td>
                    <td className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm xl:table-cell">
                      مانده از قبل
                    </td>
                  </tr>
                  {rows.map((r: any) => {
                    const date = new Date(r.createdAt)
                    let typeFa =
                      r.type === 'DEPOSIT'
                        ? 'واریز'
                        : r.type === 'WITHDRAWAL'
                          ? 'برداشت'
                          : r.type === 'TRANSFER'
                            ? 'حواله'
                            : r.type === 'TRADE'
                              ? 'معامله'
                              : r.type
                    if (r.type === 'TRADE' && r.trade) {
                      typeFa =
                        r.trade.side === 'BUY'
                          ? 'خرید'
                          : r.trade.side === 'SELL'
                            ? 'فروش'
                            : 'معامله'
                    }
                    let wDebit = ''
                    let wCredit = ''
                    if (r.trade) {
                      const q = Number(r.trade.quantity)
                      const unit = r.trade.product?.unit || 'GRAM'
                      const unitLabel =
                        unit === 'GRAM'
                          ? 'گرم'
                          : unit === 'MESGHAL'
                            ? 'مثقال'
                            : unit === 'PIECE'
                              ? 'عدد'
                              : 'گرم'
                      const formattedQty = `${q.toLocaleString('fa-IR')} ${unitLabel}`

                      if (r.trade.side === 'BUY') {
                        runningWeight += q
                        wCredit = formattedQty
                      } else {
                        runningWeight -= q
                        wDebit = formattedQty
                      }
                    }
                    let fDebit = ''
                    let fCredit = ''
                    const amt = Number(r.amount)
                    if (r.type === 'DEPOSIT') {
                      runningFinancial += amt
                      fCredit = formatCurrencyToman(rialToToman(amt))
                    } else if (r.type === 'WITHDRAWAL') {
                      runningFinancial -= amt
                      fDebit = formatCurrencyToman(rialToToman(amt))
                    } else if (r.type === 'TRADE' && r.trade) {
                      const tradeAmount =
                        Number(r.trade.price) * Number(r.trade.quantity)
                      if (r.trade.side === 'BUY') {
                        runningFinancial -= tradeAmount
                        fDebit = formatCurrencyToman(rialToToman(tradeAmount))
                      } else {
                        runningFinancial += tradeAmount
                        fCredit = formatCurrencyToman(rialToToman(tradeAmount))
                      }
                    }
                    const finBalanceFa =
                      runningFinancial < 0
                        ? `‎−${formatCurrencyToman(
                            rialToToman(Math.abs(runningFinancial))
                          )
                            .replace('تومان', '')
                            .trim()} تومان`
                        : formatCurrencyToman(rialToToman(runningFinancial))

                    let wBalanceFa = formatWeightGram(runningWeight)
                    if (r.trade && r.trade.product?.unit) {
                      const unit = r.trade.product.unit
                      const unitLabel =
                        unit === 'GRAM'
                          ? 'گرم'
                          : unit === 'MESGHAL'
                            ? 'مثقال'
                            : unit === 'PIECE'
                              ? 'عدد'
                              : 'گرم'
                      wBalanceFa = `${runningWeight.toLocaleString('fa-IR')} ${unitLabel}`
                    }
                    const ref =
                      r.reference ||
                      r.depositId ||
                      r.withdrawalId ||
                      r.transferId ||
                      r.tradeId ||
                      ''
                    let desc = r.meta?.note || ''
                    if (r.trade) {
                      desc =
                        r.trade.product?.name ?? r.trade.productId ?? 'محصول'
                    } else if (
                      r.type === 'DEPOSIT' ||
                      r.type === 'WITHDRAWAL'
                    ) {
                      desc =
                        desc ||
                        (r.type === 'DEPOSIT' ? 'واریز وجه' : 'برداشت وجه')
                    } else if (r.type === 'TRANSFER') {
                      desc = desc || 'حواله'
                    }
                    return (
                      <tr key={r.id} className="table-row-golden">
                        <td className="border px-1 py-1 text-xs md:px-2 md:text-sm">
                          {toPersianDigits(date.toLocaleDateString('fa-IR'))}
                        </td>
                        <td className="hidden border px-1 py-1 text-xs sm:table-cell md:px-2 md:text-sm">
                          {toPersianDigits(String(ref || ''))}
                        </td>
                        <td className="border px-1 py-1 text-xs md:px-2 md:text-sm">
                          {typeFa}
                        </td>
                        <td className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell">
                          {wDebit}
                        </td>
                        <td className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell">
                          {wCredit}
                        </td>
                        <td className="hidden border px-1 py-1 text-xs md:table-cell md:px-2 md:text-sm">
                          {wBalanceFa}
                        </td>
                        <td className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell">
                          {fDebit}
                        </td>
                        <td className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm lg:table-cell">
                          {fCredit}
                        </td>
                        <td className="border px-1 py-1 text-xs md:px-2 md:text-sm">
                          {finBalanceFa}
                        </td>
                        <td className="hidden border px-1 py-1 text-xs md:px-2 md:text-sm xl:table-cell">
                          {desc}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* تب تراکنش‌ها: لیست ساده‌تر تراکنش‌ها بدون ستون‌های بدهکار/بستانکار */}
      {activeTab === 'transactions' && (
        <>
          {/* فیلترها (مشترک) */}
          {FiltersCard}

          {/* راهنمای کوتاه تب تراکنش‌ها */}
          <Card className="mt-3 p-3 text-[11px] text-muted-foreground dark:border-amber-500/20 md:mt-4 md:p-4 md:text-xs">
            <p className="mb-1">
              در این بخش، تراکنش‌های شما به‌صورت لیست ساده نمایش داده می‌شود.
            </p>
            <p>
              برای مشاهده دفتر کامل حساب با ستون‌های بدهکار / بستانکار /
              ته‌حساب، می‌توانید به تب{' '}
              <span className="font-semibold">«صورتحساب»</span> بروید.
            </p>
          </Card>

          {!hasTransactions && (
            <Card className="mt-3 p-6 text-center text-sm text-muted-foreground dark:border-amber-500/20 md:mt-4">
              <p>در بازه و فیلتر انتخاب‌شده، هیچ تراکنشی ثبت نشده است.</p>
              <p className="mt-1 text-xs">
                می‌توانید بازه تاریخ را بزرگ‌تر کنید یا نوع سند را روی «همه
                انواع» قرار دهید.
              </p>
            </Card>
          )}

          {hasTransactions && (
            <Card className="mt-3 p-3 dark:border-amber-500/20 md:mt-4 md:p-4">
              <div className="space-y-2">
                {rows.map((r: any) => {
                  const date = new Date(r.createdAt)
                  const isExpanded = expandedId === r.id
                  const timeText = toPersianDigits(
                    date.toLocaleTimeString('fa-IR', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })
                  )

                  let typeFa =
                    r.type === 'DEPOSIT'
                      ? 'واریز'
                      : r.type === 'WITHDRAWAL'
                        ? 'برداشت'
                        : r.type === 'TRANSFER'
                          ? 'حواله'
                          : r.type === 'TRADE'
                            ? 'معامله'
                            : r.type

                  let typeBadgeClass =
                    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  if (r.type === 'DEPOSIT') {
                    typeBadgeClass =
                      'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                  } else if (r.type === 'WITHDRAWAL') {
                    typeBadgeClass =
                      'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                  } else if (r.type === 'TRANSFER') {
                    typeBadgeClass =
                      'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300'
                  }

                  if (r.type === 'TRADE' && r.trade) {
                    // برای معاملات، رنگ و متن را بر اساس خرید/فروش تنظیم می‌کنیم
                    if (r.trade.side === 'BUY') {
                      typeFa = 'خرید'
                      typeBadgeClass =
                        'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                    } else if (r.trade.side === 'SELL') {
                      typeFa = 'فروش'
                      typeBadgeClass =
                        'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                    } else {
                      typeFa = 'معامله'
                      typeBadgeClass =
                        'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                    }
                  }

                  // توضیح / شرح
                  let desc = r.meta?.note || ''
                  let extraLine = ''
                  let qtyText = '' // ستون مقدار برای معاملات
                  if (r.trade) {
                    const unit = r.trade.product?.unit || 'GRAM'
                    const unitLabel =
                      unit === 'GRAM'
                        ? 'گرم'
                        : unit === 'MESGHAL'
                          ? 'مثقال'
                          : unit === 'PIECE'
                            ? 'عدد'
                            : 'گرم'
                    const qty = Number(r.trade.quantity || 0)
                    qtyText = `${qty.toLocaleString('fa-IR')} ${unitLabel}`
                    const productName =
                      r.trade.product?.name ?? r.trade.productId ?? 'محصول'
                    extraLine = `${productName} – ${qtyText}`
                    desc = desc || productName
                  } else if (r.type === 'DEPOSIT' || r.type === 'WITHDRAWAL') {
                    desc =
                      desc ||
                      (r.type === 'DEPOSIT' ? 'واریز وجه' : 'برداشت وجه')
                  } else if (r.type === 'TRANSFER') {
                    desc = desc || 'حواله'
                  }

                  // مبلغ خالص (ورودی مثبت، خروجی منفی)
                  let netAmount = 0
                  if (r.type === 'DEPOSIT') {
                    netAmount = Number(r.amount || 0)
                  } else if (r.type === 'WITHDRAWAL') {
                    netAmount = -Number(r.amount || 0)
                  } else if (r.type === 'TRADE' && r.trade) {
                    const tradeAmount =
                      Number(r.trade.price) * Number(r.trade.quantity)
                    netAmount =
                      r.trade.side === 'BUY' ? -tradeAmount : tradeAmount
                  } else if (r.type === 'TRANSFER') {
                    netAmount = Number(r.amount || 0)
                  }

                  const isPositive = netAmount > 0
                  const isNegative = netAmount < 0
                  // رنگ مبلغ:
                  // - برای خرید همیشه سبز
                  // - برای فروش همیشه قرمز
                  // - بقیه بر اساس مثبت/منفی بودن
                  let amountClass = 'text-muted-foreground'
                  if (r.type === 'TRADE' && r.trade) {
                    amountClass =
                      r.trade.side === 'BUY'
                        ? 'text-green-600 dark:text-green-400'
                        : 'text-red-600 dark:text-red-400'
                  } else if (isPositive) {
                    amountClass = 'text-green-600 dark:text-green-400'
                  } else if (isNegative) {
                    amountClass = 'text-red-600 dark:text-red-400'
                  }

                  const amountText = formatCurrencyToman(
                    rialToToman(Math.abs(netAmount || 0))
                  )
                    .replace('تومان', '')
                    .trim()

                  const dateText = toPersianDigits(
                    date.toLocaleDateString('fa-IR')
                  )

                  return (
                    <div
                      key={r.id}
                      className="border-b py-1.5 text-sm last:border-0"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          {/* سه ستون: نوع تراکنش، کالا، مقدار (تاریخ/ساعت فقط در جزئیات) */}
                          <div className="mb-0.5 grid grid-cols-2 items-center gap-1 md:grid-cols-3">
                            <div className="flex items-center gap-1">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium md:text-[11px] ${typeBadgeClass}`}
                              >
                                {typeFa}
                              </span>
                            </div>
                            <div className="truncate text-[11px] text-muted-foreground md:text-xs">
                              {desc}
                            </div>
                            <div className="text-[11px] text-muted-foreground md:text-xs">
                              {qtyText || '—'}
                            </div>
                          </div>
                          {extraLine && (
                            <div className="mt-0.5 truncate text-[10px] text-muted-foreground/80 md:text-[11px]">
                              {extraLine}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <div
                            className={`text-left font-semibold ${amountClass}`}
                          >
                            {/* برای خریدها علامت منفی نشان داده نمی‌شود، فقط رنگ قرمز/سبز کافی است */}
                            {isNegative &&
                            !(
                              r.type === 'TRADE' &&
                              r.trade &&
                              r.trade.side === 'BUY'
                            )
                              ? '‎−'
                              : ''}
                            {amountText}{' '}
                            <span className="text-[11px]">تومان</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : r.id)
                            }
                            className="text-[10px] text-amber-700 hover:underline dark:text-amber-300 md:text-[11px]"
                          >
                            {isExpanded ? 'بستن جزئیات' : 'جزئیات'}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-1.5 space-y-1.5 rounded-md bg-muted/40 px-2 py-2 text-[11px] text-muted-foreground dark:bg-amber-950/30 md:text-xs">
                          <div className="grid grid-cols-2 gap-1.5 md:grid-cols-3">
                            <div>
                              <span className="font-medium">تاریخ:</span>{' '}
                              <span>{dateText}</span>
                            </div>
                            <div>
                              <span className="font-medium">ساعت:</span>{' '}
                              <span>{timeText}</span>
                            </div>
                            <div>
                              <span className="font-medium">وضعیت:</span>{' '}
                              <span>{r.status || '—'}</span>
                            </div>
                            <div>
                              <span className="font-medium">شماره سند:</span>{' '}
                              <span>
                                {toPersianDigits(
                                  String(r.reference || r.id || '—')
                                )}
                              </span>
                            </div>
                            <div>
                              <span className="font-medium">نوع:</span>{' '}
                              <span>{typeFa}</span>
                            </div>
                            <div>
                              <span className="font-medium">مبلغ:</span>{' '}
                              <span className={amountClass}>
                                {formatCurrencyToman(
                                  rialToToman(Math.abs(netAmount || 0))
                                )}
                              </span>
                            </div>
                          </div>

                          {r.type === 'TRADE' && r.trade && (
                            <div className="grid grid-cols-2 gap-1.5 border-t border-dashed border-border/40 pt-1 md:grid-cols-3">
                              <div>
                                <span className="font-medium">کالا:</span>{' '}
                                <span>
                                  {r.trade.product?.name ??
                                    r.trade.productId ??
                                    'محصول'}
                                </span>
                              </div>
                              <div>
                                <span className="font-medium">مقدار:</span>{' '}
                                <span>{qtyText}</span>
                              </div>
                              <div>
                                <span className="font-medium">مظنه واحد:</span>{' '}
                                <span>
                                  {formatCurrencyToman(
                                    rialToToman(Number(r.trade.price || 0))
                                  )}
                                </span>
                              </div>
                              <div>
                                <span className="font-medium">ارزش کل:</span>{' '}
                                <span className={amountClass}>
                                  {formatCurrencyToman(
                                    rialToToman(
                                      Number(r.trade.price || 0) *
                                        Number(r.trade.quantity || 0)
                                    )
                                  )}
                                </span>
                              </div>
                              {r.trade.note && (
                                <div className="col-span-2 md:col-span-3">
                                  <span className="font-medium">توضیحات:</span>{' '}
                                  <span>{r.trade.note}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </Card>
          )}
        </>
      )}
    </>
  )
}

export default TransactionsClient
