'use client'
import * as React from 'react'
import type { Session } from 'next-auth'
import { Card } from '@/components/ui/card'
import { Portfolio } from '@/components/dashboard/portfolio'
import { Spinner } from '@/components/ui/spinner'
import {
  formatCurrencyToman,
  rialToToman,
  formatWeightGram
} from '@/lib/format'
import { apiFetch } from '@/lib/api'
import type { DebtCalculationMode } from '@/lib/finance'

interface AssetInfo {
  name: string
  symbol: string
  unit: string
  category: string
  weight: number
  value: number
  hasBalance: boolean
}

interface BalanceData {
  cash: number // موجودی نقدی (تومان)
  debt: number // بدهی نقدی (تومان)
  debtMode?: DebtCalculationMode
  assetSummary: Record<string, AssetInfo> // موجودی طلا به تفکیک محصول
  totalValue: number // مجموع نقدی + ارزش طلا (ریال) - فقط برای سازگاری داخلی
  totalWeight: number // مجموع وزن طلا
  lastUpdated: string
}

export function AccountBalance({
  session,
  sessionStatus
}: {
  session?: Session | null
  sessionStatus?: 'authenticated' | 'unauthenticated' | 'loading'
}) {
  // Session passed as prop to prevent duplicate useSession() calls
  const status =
    sessionStatus || (session ? 'authenticated' : 'unauthenticated')
  const [balance, setBalance] = React.useState<BalanceData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [lastFetch, setLastFetch] = React.useState<number>(0)

  // ✅ FIXED: Memoize loadBalance with stable dependencies to prevent re-creation
  const loadBalance = React.useCallback(
    async (force = false) => {
      // Don't load if not authenticated
      if (status !== 'authenticated') {
        setLoading(false)
        return
      }
      // Prevent too frequent requests (minimum 5 seconds between requests)
      const now = Date.now()
      if (!force && now - lastFetchRef.current < 5000) {
        return
      }

      try {
        setLoading(true)
        setError(null)

        const data = await apiFetch<BalanceData>('/api/dashboard/balance', {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache'
          }
        })

        setBalance(data)
        lastFetchRef.current = now
        setLastFetch(now)
      } catch (e: any) {
        const msg: string = e?.message || ''
        if (msg.includes('دسترسی غیرمجاز') || msg.includes('Unauthorized')) {
          setError('برای مشاهده موجودی لطفاً وارد شوید.')
        } else {
          setError('خطا در بارگذاری موجودی')
        }
        // کاهش نویز لاگ‌ها
        if (!(msg.includes('دسترسی غیرمجاز') || msg.includes('Unauthorized'))) {
          console.error('Failed to load balance:', e)
        }
      } finally {
        setLoading(false)
      }
    },
    [status]
  ) // ✅ FIXED: Remove lastFetch from deps, use ref instead

  // ✅ FIXED: Use ref to track last fetch time and prevent re-creation of loadBalance
  const lastFetchRef = React.useRef(0)
  const hasLoadedRef = React.useRef(false)

  React.useEffect(() => {
    if (status !== 'authenticated') {
      setLoading(false)
      return
    }

    // ✅ FIXED: Only load once on mount, not on every status change
    if (!hasLoadedRef.current) {
      hasLoadedRef.current = true
      loadBalance()
    }
  }, [status, loadBalance])

  if (loading) {
    return (
      <Card className="p-6 dark:border-slate-700 dark:bg-[#0e203f]">
        <div className="flex items-center justify-center py-8">
          <Spinner size={24} />
          <span className="mr-2 text-muted-foreground">
            در حال بارگذاری موجودی...
          </span>
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className="p-6 dark:border-slate-700 dark:bg-[#0e203f]">
        {error.includes('وارد') ? (
          <div className="text-center">
            <p className="mb-2 text-amber-500">{error}</p>
            {/* ✅ UX: استفاده از مسیر استاندارد ورود مشابه سایر بخش‌ها */}
            <a
              href="/auth/signin?callbackUrl=/transactions"
              className="text-sm text-blue-600 hover:underline"
            >
              ورود به حساب
            </a>
          </div>
        ) : (
          <div className="text-center text-red-600">
            <p>{error}</p>
            <button
              onClick={() => loadBalance(true)}
              className="mt-2 text-sm text-blue-600 hover:underline"
            >
              تلاش مجدد
            </button>
          </div>
        )}
      </Card>
    )
  }

  if (!balance) return null

  // ✅ FIXED: cash قبلاً به تومان است (از getCashBalance)، پس نیازی به تبدیل ندارد
  const cashToman = balance.cash

  // ✅ NEW: برای سازگاری با داشبورد اصلی، بدهی نقدی در UI به این شکل محاسبه می‌شود:
  // 1) اگر بدهی ذخیره‌شده در ledger (balance.debt) وجود داشته باشد → همان را نشان بده.
  // 2) اگر ledger خالی است ولی موجودی نقدی منفی است → قدر مطلق موجودی نقدی را به‌عنوان بدهی نشان بده
  //    (همان منطقی که در کارت صورتحساب داشبورد برای «بدهی نقدی» استفاده می‌شود).
  const storedDebtToman = typeof balance.debt === 'number' ? balance.debt : 0
  const debtMode = balance.debtMode || 'FROZEN_SUM'
  const cashDebtToman = cashToman < 0 ? Math.abs(cashToman) : 0
  const uiDebtToman =
    debtMode === 'MARK_TO_MARKET'
      ? cashDebtToman
      : storedDebtToman > 0
        ? storedDebtToman
        : cashDebtToman

  // ✅ NEW: ارزش طلا بر اساس جمع قیمت فروش روز محصولات (SELL)
  // assetSummary[...].value در ریال است و قبلاً با قیمت SELL محاسبه شده است.
  const goldValueRial = Object.values(balance.assetSummary || {}).reduce(
    (sum, asset) => sum + (asset.hasBalance ? Number(asset.value || 0) : 0),
    0
  )
  const goldValueToman = rialToToman(goldValueRial)

  return (
    <Card className="hover-golden p-6 dark:border-slate-700 dark:bg-[#0e203f]">
      <div className="mb-4">
        <h2 className="gradient-text heading-gold text-xl font-bold">
          موجودی حساب
        </h2>
        <p className="text-sm text-muted-foreground">
          آخرین بروزرسانی:{' '}
          {new Date(balance.lastUpdated).toLocaleString('fa-IR')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {/* Cash Balance - همیشه جدا از بدهی نقدی */}
        <div className="balance-card-golden rounded-lg border-2 border-blue-200 bg-blue-50 p-3 dark:border-blue-800/40 dark:bg-blue-900/20 sm:p-4">
          <div className="text-xs font-medium text-blue-700 dark:text-blue-300 sm:text-sm">
            موجودی نقدی
          </div>
          <div className="mt-1 text-lg font-bold text-blue-900 dark:text-blue-100 sm:text-xl lg:text-2xl">
            {formatCurrencyToman(Math.max(0, cashToman))}
          </div>
          <div className="text-xs text-blue-600 dark:text-blue-400">
            واحد: تومان
          </div>
        </div>

        {/* Cash Debt - بدهی نقدی کاملاً جدا نمایش داده می‌شود */}
        <div className="balance-card-golden rounded-lg border-2 border-red-200 bg-red-50 p-3 dark:border-red-800/40 dark:bg-red-900/20 sm:p-4">
          <div className="text-xs font-medium text-red-700 dark:text-red-300 sm:text-sm">
            بدهی نقدی
          </div>
          <div className="mt-1 text-lg font-bold text-red-900 dark:text-red-100 sm:text-xl lg:text-2xl">
            {formatCurrencyToman(uiDebtToman)}
          </div>
          <div className="text-xs text-red-600 dark:text-red-400">
            واحد: تومان
          </div>
        </div>

        {/* Total Weight */}
        <div className="balance-card-golden rounded-lg border-2 border-amber-200 bg-amber-50 p-3 dark:border-amber-800/40 dark:bg-amber-900/20 sm:p-4">
          <div className="text-xs font-medium text-amber-700 dark:text-amber-300 sm:text-sm">
            مجموع وزن طلا
          </div>
          <div className="mt-1 text-lg font-bold text-amber-900 dark:text-amber-100 sm:text-xl lg:text-2xl">
            {formatWeightGram(balance.totalWeight)}
          </div>
          <div className="text-xs text-amber-600 dark:text-amber-400">
            تمام انواع طلا
          </div>
        </div>

        {/* Gold Value - فقط ارزش طلا بر اساس قیمت فروش روز محصولات */}
        <div className="balance-card-golden rounded-lg border-2 border-violet-200 bg-violet-50 p-3 dark:border-violet-800/40 dark:bg-violet-900/20 sm:p-4">
          <div className="text-xs font-medium text-violet-700 dark:text-violet-300 sm:text-sm">
            ارزش طلا (بر اساس قیمت فروش امروز)
          </div>
          <div className="mt-1 text-lg font-bold text-violet-900 dark:text-violet-100 sm:text-xl lg:text-2xl">
            {formatCurrencyToman(goldValueToman)}
          </div>
          <div className="text-xs text-violet-600 dark:text-violet-400">
            ارزش تقریبی کل موجودی طلا به تومان
          </div>
        </div>
      </div>

      {/* Asset Breakdown + نمودار ساده ترکیب دارایی */}
      {Object.keys(balance.assetSummary).length > 0 && (
        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* نمودار دونات ترکیب دارایی */}
            <div>
              <Portfolio
                summary={Object.fromEntries(
                  Object.entries(balance.assetSummary).map(
                    ([symbol, assetInfo]) => [
                      assetInfo.name || symbol,
                      Number(assetInfo.weight) || 0
                    ]
                  )
                )}
              />
            </div>

            {/* لیست متنی دارایی‌ها */}
            <div>
              <h3 className="mb-3 text-lg font-semibold text-amber-600 dark:text-amber-400">
                تفکیک دارایی‌ها
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                {Object.entries(balance.assetSummary).map(
                  ([symbol, assetInfo]) => (
                    <div
                      key={symbol}
                      className={`rounded-lg border-2 p-3 transition-all duration-200 hover:shadow-lg sm:p-4 ${
                        assetInfo.hasBalance
                          ? 'border-amber-200 bg-amber-50 dark:border-amber-600 dark:bg-amber-900/20'
                          : 'border-gray-200 bg-gray-50 dark:border-gray-600 dark:bg-gray-800/50'
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <div
                          className={`text-sm font-medium ${
                            assetInfo.hasBalance
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-gray-500 dark:text-gray-400'
                          }`}
                        >
                          {assetInfo.name}
                        </div>
                        <div
                          className={`rounded-full px-2 py-1 text-xs ${
                            assetInfo.hasBalance
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-800 dark:text-amber-200'
                              : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
                          }`}
                        >
                          {assetInfo.category}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {assetInfo.unit === 'GRAM'
                              ? 'وزن:'
                              : assetInfo.unit === 'MISQAL'
                                ? 'مثقال:'
                                : assetInfo.unit === 'PIECE'
                                  ? 'تعداد:'
                                  : 'مقدار:'}
                          </span>
                          <span
                            className={`text-lg font-bold ${
                              assetInfo.hasBalance
                                ? 'text-amber-900 dark:text-amber-100'
                                : 'text-gray-400 dark:text-gray-500'
                            }`}
                          >
                            {assetInfo.unit === 'GRAM'
                              ? formatWeightGram(assetInfo.weight)
                              : assetInfo.unit === 'MISQAL'
                                ? `${assetInfo.weight} مثقال`
                                : assetInfo.unit === 'PIECE'
                                  ? `${assetInfo.weight} عدد`
                                  : `${assetInfo.weight} ${assetInfo.unit}`}
                          </span>
                        </div>

                        {assetInfo.hasBalance && (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              ارزش:
                            </span>
                            <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                              {formatCurrencyToman(
                                rialToToman(assetInfo.value)
                              )}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            واحد:
                          </span>
                          <span className="text-xs text-gray-600 dark:text-gray-300">
                            {assetInfo.unit === 'GRAM'
                              ? 'گرم'
                              : assetInfo.unit === 'MISQAL'
                                ? 'مثقال'
                                : assetInfo.unit === 'PIECE'
                                  ? 'عدد'
                                  : assetInfo.unit}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Refresh Button */}
      <div className="mt-4 flex justify-end">
        <button
          onClick={() => loadBalance(true)}
          disabled={loading}
          className="btn-golden-hover rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-600"
        >
          {loading ? 'در حال بروزرسانی...' : 'بروزرسانی موجودی'}
        </button>
      </div>
    </Card>
  )
}
