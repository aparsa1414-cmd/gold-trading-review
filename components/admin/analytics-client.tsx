'use client'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { formatCurrencyIRR, formatDateJalali } from '@/lib/format'
import { formatTxTypeFa } from '@/lib/format'
import {
  TrendingUp,
  TrendingDown,
  Users,
  DollarSign,
  ArrowUpDown
} from 'lucide-react'
import type { AnalyticsData } from '@/lib/admin-analytics-data'

const DailyTransactionsChart = dynamic(
  () =>
    import('@/app/admin/analytics/daily-transactions-chart').then((m) => ({
      default: m.DailyTransactionsChart
    })),
  {
    ssr: false,
    loading: () => <div className="h-64 animate-pulse rounded bg-gray-100" />
  }
)

const AssetAllocationChart = dynamic(
  () =>
    import('@/components/trading/asset-allocation-chart').then((m) => ({
      default: m.AssetAllocationChart
    })),
  { ssr: false }
)

interface AnalyticsClientProps {
  initialData: AnalyticsData
}

export function AnalyticsClient({ initialData }: AnalyticsClientProps) {
  const [data, setData] = React.useState<AnalyticsData>(initialData)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [range, setRange] = React.useState(initialData.range || '30d')

  const load = React.useCallback(async (selectedRange: string) => {
    try {
      setLoading(true)
      setError(null)

      const r = await fetch(
        `/api/admin/analytics/transactions?range=${selectedRange}`,
        { cache: 'no-store' }
      )

      if (!r.ok) {
        throw new Error(`HTTP ${r.status}: ${r.statusText}`)
      }

      const j = await r.json()

      if (!j.ok) {
        throw new Error(j.message || 'خطا در بارگذاری')
      }

      setData(j)
    } catch (e: any) {
      console.error('Load error:', e)
      setError(e?.message ?? 'خطا در بارگذاری')
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (range !== initialData.range) {
      load(range)
    }
  }, [range, load, initialData.range])

  const handleRangeChange = (newRange: string) => {
    setRange(newRange)
  }

  if (error) {
    return (
      <main className="py-20 text-center">
        <p className="mb-4 text-red-600">{error}</p>
        <Button onClick={() => load(range)}>تلاش مجدد</Button>
      </main>
    )
  }

  if (
    !data ||
    !data.summary ||
    !data.deposits ||
    !data.withdrawals ||
    !data.trades ||
    !data.transactions
  ) {
    return (
      <main className="py-20 text-center">
        <p className="text-muted-foreground">داده‌ای برای نمایش وجود ندارد</p>
      </main>
    )
  }

  const rangeOptions = [
    { value: '7d', label: '۷ روز گذشته' },
    { value: '30d', label: '۳۰ روز گذشته' },
    { value: '90d', label: '۹۰ روز گذشته' },
    { value: '365d', label: 'یک سال گذشته' }
  ]

  // Prepare chart data with null safety
  const transactionTypeData = (data.transactions?.byType || []).map((t) => ({
    name: formatTxTypeFa(t.type),
    value: t.amount
  }))

  const dailyChartData = (data.transactions?.daily || []).map((d) => ({
    date: d.date,
    amount: d.amount,
    count: d.count
  }))

  return (
    <main className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="gradient-text heading-gold text-3xl font-bold">
            آنالیتیکس تراکنش‌ها
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            از {formatDateJalali(data.start)} تا {formatDateJalali(data.end)}
          </p>
        </div>
        <div className="flex gap-2">
          {rangeOptions.map((opt) => (
            <Button
              key={opt.value}
              variant={range === opt.value ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleRangeChange(opt.value)}
              disabled={loading}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="py-4 text-center">
          <p className="text-muted-foreground">در حال بارگذاری...</p>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="flex items-center justify-between">
            <div>
              <div className="mb-1 text-sm text-muted-foreground">
                کل تراکنش‌ها
              </div>
              <div className="text-2xl font-bold">
                {data.summary.totalTransactionCount.toLocaleString('fa-IR')}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {formatCurrencyIRR(data.summary.totalTransactionAmount)}
              </div>
            </div>
            <ArrowUpDown className="h-8 w-8 text-amber-600 dark:text-amber-400" />
          </div>
        </Card>

        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="flex items-center justify-between">
            <div>
              <div className="mb-1 text-sm text-muted-foreground">واریزها</div>
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                {formatCurrencyIRR(data.summary.totalDepositAmount)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {data.deposits.count.toLocaleString('fa-IR')} تراکنش
              </div>
            </div>
            <TrendingUp className="h-8 w-8 text-green-600 dark:text-green-400" />
          </div>
        </Card>

        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="flex items-center justify-between">
            <div>
              <div className="mb-1 text-sm text-muted-foreground">
                برداشت‌ها
              </div>
              <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                {formatCurrencyIRR(data.summary.totalWithdrawalAmount)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {data.withdrawals.count.toLocaleString('fa-IR')} تراکنش
              </div>
            </div>
            <TrendingDown className="h-8 w-8 text-red-600 dark:text-red-400" />
          </div>
        </Card>

        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="flex items-center justify-between">
            <div>
              <div className="mb-1 text-sm text-muted-foreground">
                جریان خالص
              </div>
              <div
                className={`text-2xl font-bold ${data.summary.netFlow >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
              >
                {formatCurrencyIRR(Math.abs(data.summary.netFlow))}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {data.summary.netFlow >= 0 ? 'ورودی' : 'خروجی'}
              </div>
            </div>
            <DollarSign className="h-8 w-8 text-amber-600 dark:text-amber-400" />
          </div>
        </Card>
      </div>

      {/* Users and Trades Summary */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="flex items-center justify-between">
            <div>
              <div className="mb-1 text-sm text-muted-foreground">
                کل کاربران
              </div>
              <div className="text-2xl font-bold">
                {data.summary.totalUsers.toLocaleString('fa-IR')}
              </div>
            </div>
            <Users className="h-8 w-8 text-blue-600 dark:text-blue-400" />
          </div>
        </Card>

        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="flex items-center justify-between">
            <div>
              <div className="mb-1 text-sm text-muted-foreground">
                کاربران فعال
              </div>
              <div className="text-2xl font-bold">
                {data.summary.activeUsers.toLocaleString('fa-IR')}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {data.summary.totalUsers > 0
                  ? `${((data.summary.activeUsers / data.summary.totalUsers) * 100).toFixed(1)}%`
                  : '0%'}
              </div>
            </div>
            <Users className="h-8 w-8 text-green-600 dark:text-green-400" />
          </div>
        </Card>

        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="flex items-center justify-between">
            <div>
              <div className="mb-1 text-sm text-muted-foreground">معاملات</div>
              <div className="text-2xl font-bold">
                {data.summary.totalTradeCount.toLocaleString('fa-IR')}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {data.trades.totalQuantity.toFixed(2)} گرم
              </div>
            </div>
            <ArrowUpDown className="h-8 w-8 text-purple-600 dark:text-purple-400" />
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Daily Transactions Chart */}
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <h2 className="heading-gold mb-4 text-lg font-semibold">
            روند روزانه تراکنش‌ها
          </h2>
          {dailyChartData.length > 0 ? (
            <DailyTransactionsChart data={dailyChartData} />
          ) : (
            <div className="flex h-64 items-center justify-center text-muted-foreground">
              داده‌ای برای نمایش وجود ندارد
            </div>
          )}
        </Card>

        {/* Transaction Types Chart */}
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <h2 className="heading-gold mb-4 text-lg font-semibold">
            تخصیص بر اساس نوع تراکنش
          </h2>
          {transactionTypeData.length > 0 ? (
            <AssetAllocationChart data={transactionTypeData} />
          ) : (
            <div className="flex h-64 items-center justify-center text-muted-foreground">
              داده‌ای برای نمایش وجود ندارد
            </div>
          )}
        </Card>
      </div>

      {/* Detailed Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Transactions by Type */}
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <h2 className="heading-gold mb-4 text-lg font-semibold">
            تراکنش‌ها به تفکیک نوع
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b dark:border-slate-700">
                  <th className="p-2 text-right text-sm font-semibold text-muted-foreground">
                    نوع
                  </th>
                  <th className="p-2 text-right text-sm font-semibold text-muted-foreground">
                    تعداد
                  </th>
                  <th className="p-2 text-right text-sm font-semibold text-muted-foreground">
                    مبلغ
                  </th>
                </tr>
              </thead>
              <tbody>
                {(data.transactions?.byType || []).map((t) => (
                  <tr
                    key={t.type}
                    className="border-b hover:bg-muted/50 dark:border-slate-700 dark:hover:bg-slate-800/50"
                  >
                    <td className="p-2 text-sm">{formatTxTypeFa(t.type)}</td>
                    <td className="p-2 text-left text-sm">
                      {t.count.toLocaleString('fa-IR')}
                    </td>
                    <td className="p-2 text-left text-sm">
                      {formatCurrencyIRR(t.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Trades by Side */}
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <h2 className="heading-gold mb-4 text-lg font-semibold">
            معاملات به تفکیک نوع
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b dark:border-slate-700">
                  <th className="p-2 text-right text-sm font-semibold text-muted-foreground">
                    نوع
                  </th>
                  <th className="p-2 text-right text-sm font-semibold text-muted-foreground">
                    تعداد
                  </th>
                  <th className="p-2 text-right text-sm font-semibold text-muted-foreground">
                    وزن (گرم)
                  </th>
                </tr>
              </thead>
              <tbody>
                {(data.trades?.bySide || []).map((t) => (
                  <tr
                    key={t.side}
                    className="border-b hover:bg-muted/50 dark:border-slate-700 dark:hover:bg-slate-800/50"
                  >
                    <td className="p-2 text-sm">
                      {t.side === 'BUY' ? 'خرید' : 'فروش'}
                    </td>
                    <td className="p-2 text-left text-sm">
                      {t.count.toLocaleString('fa-IR')}
                    </td>
                    <td className="p-2 text-left text-sm">
                      {Number(t.quantity.toFixed(2)).toLocaleString('fa-IR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Averages */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="mb-1 text-sm text-muted-foreground">
            میانگین واریز
          </div>
          <div className="text-xl font-bold">
            {formatCurrencyIRR(data.deposits.average)}
          </div>
        </Card>
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="mb-1 text-sm text-muted-foreground">
            میانگین برداشت
          </div>
          <div className="text-xl font-bold">
            {formatCurrencyIRR(data.withdrawals.average)}
          </div>
        </Card>
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="mb-1 text-sm text-muted-foreground">
            میانگین وزن معامله
          </div>
          <div className="text-xl font-bold">
            {Number(data.trades.averageQuantity.toFixed(2)).toLocaleString(
              'fa-IR'
            )}{' '}
            گرم
          </div>
        </Card>
      </div>
    </main>
  )
}
