'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import {
  formatCurrencyToman,
  rialToToman,
  formatWeightGram
} from '@/lib/format'
import { apiFetch } from '@/lib/api'

interface InvoiceSummaryData {
  cashBalance: number
  debt?: number
  debtMode?: 'FROZEN_SUM' | 'MARK_TO_MARKET'
  totalAssets: number
  totalValue: number
  assetBreakdown: Array<{
    symbol: string
    name: string
    weight: number
    unit: string
    value: number
    price: number
  }>
  lastUpdated: string
}

interface InvoiceSummaryProps {
  initialData?: InvoiceSummaryData | null
}

export function InvoiceSummary({ initialData }: InvoiceSummaryProps) {
  const [data, setData] = React.useState<InvoiceSummaryData | null>(
    () => initialData ?? null
  )
  const [loading, setLoading] = React.useState(() => !initialData)
  const [error, setError] = React.useState<string | null>(null)

  const loadData = React.useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const balanceData = await apiFetch('/api/dashboard/balance', {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' }
      })

      // Transform the data for invoice display
      // cash به تومان و totalValue به ریال است
      const cashRial = (balanceData.cash || 0) * 10 // تومان → ریال
      const invoiceData: InvoiceSummaryData = {
        cashBalance: balanceData.cash || 0, // به تومان (برای نمایش)
        debt: balanceData.debt, // بدهی (به تومان) - calculated using configured mode
        debtMode: balanceData.debtMode, // Current debt calculation mode
        totalAssets: (balanceData.totalValue || 0) - cashRial, // فقط ارزش طلا (به ریال)
        totalValue: balanceData.totalValue || 0, // کل ارزش (نقدی + طلا) به ریال
        assetBreakdown: Object.entries(balanceData.assetSummary || {}).map(
          ([symbol, asset]: [string, any]) => ({
            symbol,
            name: asset.name || symbol,
            weight: asset.weight || 0,
            unit: asset.unit || 'GRAM',
            value: asset.value || 0,
            price:
              asset.weight && asset.weight > 0
                ? (asset.value || 0) / asset.weight
                : 0 // Calculate price per unit
          })
        ),
        lastUpdated: balanceData.lastUpdated || new Date().toISOString()
      }

      setData(invoiceData)
    } catch (e: any) {
      const msg: string = e?.message || ''
      if (msg.includes('دسترسی غیرمجاز') || msg.includes('Unauthorized')) {
        setError('برای مشاهده صورتحساب لطفاً وارد شوید.')
      } else {
        setError('خطا در بارگذاری صورتحساب')
      }
      if (!(msg.includes('دسترسی غیرمجاز') || msg.includes('Unauthorized'))) {
        console.error('Failed to load invoice data:', e)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (initialData) return
    loadData()
  }, [loadData, initialData])

  if (loading) {
    return (
      <Card className="p-6 dark:border-slate-700 dark:bg-[#0e203f]">
        <div className="flex items-center justify-center py-8">
          <Spinner size={24} />
          <span className="mr-2 text-muted-foreground">
            در حال بارگذاری صورتحساب...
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
            {/* ✅ UX: استفاده از مسیر استاندارد احراز هویت */}
            <a
              href="/auth/signin?callbackUrl=/dashboard"
              className="text-sm text-blue-600 hover:underline"
            >
              ورود به حساب
            </a>
          </div>
        ) : (
          <div className="text-center text-red-600">
            <p>{error}</p>
            <button
              onClick={loadData}
              className="mt-2 text-sm text-blue-600 hover:underline"
            >
              تلاش مجدد
            </button>
          </div>
        )}
      </Card>
    )
  }

  if (!data) return null

  // ✅ FIXED: cashBalance قبلاً به تومان است (از getCashBalance)، پس نیازی به تبدیل ندارد
  const cashToman = data.cashBalance
  const assetsToman = rialToToman(data.totalAssets) // totalAssets به ریال است
  const debtAmount = typeof data.debt === 'number' ? data.debt : 0

  return (
    <Card className="hover-golden rounded-xl p-3 dark:border-slate-700 dark:bg-[#0e203f] sm:p-6">
      <div className="mb-4 sm:mb-6">
        <h2 className="gradient-text heading-gold mb-1 text-lg font-bold sm:mb-2 sm:text-2xl">
          صورتحساب حساب
        </h2>
        <p className="text-xs text-muted-foreground sm:text-sm">
          آخرین بروزرسانی: {new Date(data.lastUpdated).toLocaleString('fa-IR')}
        </p>
      </div>

      {/* Debt Warning / Info Banner */}
      {(() => {
        const hasDebt = debtAmount > 0
        const debtMode = data.debtMode || 'FROZEN_SUM'

        if (!hasDebt) return null

        // FROZEN_SUM mode: Show warning about customer debt with settle CTA
        if (debtMode === 'FROZEN_SUM') {
          return (
            <div className="mb-6 rounded-lg border-2 border-red-300 bg-red-50 p-4 dark:border-red-700/50 dark:bg-red-900/30">
              <div className="flex items-start gap-3">
                <svg
                  className="mt-0.5 h-6 w-6 flex-shrink-0 text-red-600 dark:text-red-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
                <div className="flex-1">
                  <h3 className="mb-1 font-semibold text-red-800 dark:text-red-200">
                    هشدار بدهی نقدی
                  </h3>
                  <p className="mb-2 text-sm text-red-700 dark:text-red-300">
                    شما در حال حاضر {formatCurrencyToman(debtAmount)} تومان بدهی
                    نقدی دارید. لطفاً در اسرع وقت نسبت به تسویه حساب اقدام
                    فرمایید.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a
                      href="/deposit"
                      className="inline-flex items-center gap-1 rounded-md bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-600"
                    >
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                        />
                      </svg>
                      واریز وجه
                    </a>
                    {cashToman > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await fetch('/api/debt/settle', {
                              method: 'POST'
                            })
                            const j = await res.json().catch(() => ({}))
                            if (!res.ok || !j.ok) {
                              alert(j?.message || 'خطا در تسویه بدهی')
                              return
                            }
                            // پس از تسویه، صورتحساب را مجدداً بارگذاری کن
                            loadData()
                          } catch (e) {
                            console.error('Debt settlement failed', e)
                            alert('خطا در تسویه بدهی')
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-md border-2 border-red-300 bg-white px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 dark:border-red-700 dark:bg-red-950 dark:text-red-300 dark:hover:bg-red-900"
                      >
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                        تسویه بدهی از موجودی نقدی
                      </button>
                    )}
                    <a
                      href="/transactions"
                      className="inline-flex items-center gap-1 rounded-md border-2 border-red-300 bg-white px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 dark:border-red-700 dark:bg-red-950 dark:text-red-300 dark:hover:bg-red-900"
                    >
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                        />
                      </svg>
                      مشاهده تراکنش‌ها
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )
        }

        // MARK_TO_MARKET mode: Show informational banner about gold value
        if (debtMode === 'MARK_TO_MARKET') {
          return (
            <div className="mb-6 rounded-lg border-2 border-amber-300 bg-amber-50 p-4 dark:border-amber-700/50 dark:bg-amber-900/30">
              <div className="flex items-start gap-3">
                <svg
                  className="mt-0.5 h-6 w-6 flex-shrink-0 text-amber-600 dark:text-amber-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <div className="flex-1">
                  <h3 className="mb-1 font-semibold text-amber-800 dark:text-amber-200">
                    ارزش بازار موجودی طلا
                  </h3>
                  <p className="mb-2 text-sm text-amber-700 dark:text-amber-300">
                    موجودی طلای شما در حال حاضر{' '}
                    {formatCurrencyToman(debtAmount)} تومان ارزش دارد (بر اساس
                    قیمت فروش امروز). این مبلغ «بدهی نقدی» نیست، بلکه نشان‌دهنده
                    ارزشی است که در صورت فروش تمام موجودی طلای خود دریافت خواهید
                    کرد.
                  </p>
                </div>
              </div>
            </div>
          )
        }

        return null
      })()}

      {/* Summary Cards */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:mb-6 sm:grid-cols-2 sm:gap-4">
        {/* Cash Balance */}
        <div
          className={`rounded-lg border-2 p-3 transition-all sm:p-4 ${
            data.cashBalance < 0
              ? 'border-red-300 bg-red-50 shadow-red-200 dark:border-red-700/50 dark:bg-red-900/30 dark:shadow-red-900/50'
              : 'border-blue-200 bg-blue-50 dark:border-blue-800/40 dark:bg-blue-900/20'
          }`}
        >
          <div
            className={`mb-1.5 flex items-center gap-1.5 text-xs font-medium sm:mb-2 sm:gap-2 sm:text-sm ${
              data.cashBalance < 0
                ? 'text-red-700 dark:text-red-300'
                : 'text-blue-700 dark:text-blue-300'
            }`}
          >
            {data.cashBalance < 0 ? (
              <>
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
                بدهی نقدی
              </>
            ) : (
              <>
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
                موجودی نقدی
              </>
            )}
          </div>
          <div
            className={`text-lg font-bold sm:text-2xl ${
              data.cashBalance < 0
                ? 'text-red-900 dark:text-red-100'
                : 'text-blue-900 dark:text-blue-100'
            }`}
          >
            {data.cashBalance < 0 ? (
              <span className="flex items-center gap-1">
                <span className="text-red-600 dark:text-red-400">−</span>
                {formatCurrencyToman(Math.abs(cashToman))}
              </span>
            ) : (
              formatCurrencyToman(cashToman)
            )}
          </div>
          {data.cashBalance < 0 && (
            <div className="mt-2 flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
              <svg
                className="h-3 w-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              نیاز به تسویه حساب دارید
            </div>
          )}
        </div>

        {/* Assets Value - Total Value of all assets based on current SELL price */}
        <div className="rounded-lg border-2 border-amber-200 bg-amber-50 p-3 dark:border-amber-800/40 dark:bg-amber-900/20 sm:p-4">
          <div className="mb-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 sm:mb-2 sm:text-sm">
            ارزش دارایی‌ها
          </div>
          <div className="text-lg font-bold text-amber-900 dark:text-amber-100 sm:text-2xl">
            {formatCurrencyToman(assetsToman)}
          </div>
        </div>
      </div>

      {/* Asset Breakdown */}
      {data.assetBreakdown.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-amber-600 dark:text-amber-400 sm:mb-4 sm:text-lg">
            تفکیک دارایی‌ها
          </h3>
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full text-[11px] sm:text-sm">
              <thead>
                <tr className="border-b dark:border-slate-700">
                  <th className="whitespace-nowrap px-1.5 py-1.5 text-right sm:px-3 sm:py-2">
                    نام
                  </th>
                  <th className="whitespace-nowrap px-1.5 py-1.5 text-right sm:px-3 sm:py-2">
                    مقدار
                  </th>
                  <th className="hidden whitespace-nowrap px-1.5 py-1.5 text-right sm:table-cell sm:px-3 sm:py-2">
                    قیمت واحد
                  </th>
                  <th className="whitespace-nowrap px-1.5 py-1.5 text-right sm:px-3 sm:py-2">
                    ارزش
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.assetBreakdown.map((asset, index) => (
                  <tr
                    key={index}
                    className="border-b hover:bg-amber-50/50 dark:border-slate-700 dark:hover:bg-amber-900/20"
                  >
                    <td className="max-w-[80px] truncate px-1.5 py-2 font-medium sm:max-w-none sm:px-3 sm:py-3">
                      {asset.name}
                    </td>
                    <td className="whitespace-nowrap px-1.5 py-2 sm:px-3 sm:py-3">
                      {asset.unit === 'GRAM'
                        ? formatWeightGram(asset.weight)
                        : asset.unit === 'MISQAL'
                          ? `${asset.weight} مثقال`
                          : asset.unit === 'PIECE'
                            ? `${asset.weight} عدد`
                            : `${asset.weight} ${asset.unit}`}
                    </td>
                    <td className="hidden px-1.5 py-2 sm:table-cell sm:px-3 sm:py-3">
                      {formatCurrencyToman(rialToToman(asset.price))}
                    </td>
                    <td className="whitespace-nowrap px-1.5 py-2 font-semibold text-green-600 dark:text-green-400 sm:px-3 sm:py-3">
                      {formatCurrencyToman(rialToToman(asset.value))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Refresh Button */}
      <div className="mt-4 flex justify-end sm:mt-6">
        <button
          onClick={loadData}
          disabled={loading}
          className="btn-golden-hover rounded-lg bg-blue-600 px-3 py-1.5 text-xs text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-600 sm:px-4 sm:py-2 sm:text-sm"
        >
          {loading ? 'در حال بروزرسانی...' : 'بروزرسانی'}
        </button>
      </div>
    </Card>
  )
}
