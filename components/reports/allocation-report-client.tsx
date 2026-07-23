'use client'

import * as React from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { AllocationTable } from '@/components/data/allocation-table'
import { AssetAllocationChart } from '@/components/trading/asset-allocation-chart'
import { formatCurrencyIRR, formatWeightGram } from '@/lib/format'
import { apiFetch } from '@/lib/api'
import { ArrowRight, Download, Printer } from 'lucide-react'
import Link from 'next/link'

interface AllocationReportClientProps {
  initialData: {
    cash: number
    debt: number
    assetSummary: Record<string, any>
    totalValue: number
    totalWeight: number
    lastUpdated: string
  } | null
}

export function AllocationReportClient({
  initialData
}: AllocationReportClientProps) {
  const router = useRouter()
  // Session is shared via SessionProvider context - no duplicate fetch
  const { data: session, status } = useSession({ required: false })
  const [data, setData] = React.useState(initialData)
  const [loading, setLoading] = React.useState(!initialData)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (status === 'unauthenticated' || !session) {
      router.push('/auth/signin')
    }
  }, [session, status, router])

  React.useEffect(() => {
    if (status !== 'authenticated') {
      if (!initialData) {
        setLoading(false)
      }
      return
    }

    if (!initialData) {
      const loadData = async () => {
        try {
          setLoading(true)
          setError(null)
          const balanceData = await apiFetch('/api/dashboard/balance')
          if (balanceData && !balanceData.error) {
            setData(balanceData)
          } else {
            setError('خطا در بارگذاری داده‌ها')
          }
        } catch (e: any) {
          console.error('Failed to load allocation data:', e)
          setError(e?.message || 'خطا در بارگذاری داده‌ها')
        } finally {
          setLoading(false)
        }
      }
      loadData()
    }
  }, [initialData, status])

  // تبدیل assetSummary برای نمودار و جدول
  const chartData = React.useMemo(() => {
    if (!data?.assetSummary) return []
    return Object.entries(data.assetSummary)
      .map(([symbol, asset]: [string, any]) => ({
        name: asset.name || symbol,
        value: Number(asset.weight) || 0
      }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value)
  }, [data?.assetSummary])

  const tableSummary = React.useMemo(() => {
    if (!data?.assetSummary) return {}
    const summary: Record<string, number> = {}
    Object.entries(data.assetSummary).forEach(
      ([symbol, asset]: [string, any]) => {
        if (asset && typeof asset === 'object' && 'weight' in asset) {
          summary[asset.name || symbol] = Number(asset.weight) || 0
        }
      }
    )
    return summary
  }, [data?.assetSummary])

  const handlePrint = () => {
    window.print()
  }

  const handleExport = () => {
    if (!data) return

    const csvContent = [
      ['نوع دارایی', 'وزن (گرم)', 'ارزش (ریال)', 'قیمت واحد (ریال/گرم)'],
      ...Object.entries(data.assetSummary || {}).map(
        ([symbol, asset]: [string, any]) => [
          asset.name || symbol,
          (asset.weight || 0).toLocaleString('fa-IR'),
          (asset.value || 0).toLocaleString('fa-IR'),
          asset.weight && asset.weight > 0
            ? ((asset.value || 0) / asset.weight).toLocaleString('fa-IR')
            : '0'
        ]
      ),
      [
        'جمع کل',
        data.totalWeight.toLocaleString('fa-IR'),
        formatCurrencyIRR(data.totalValue),
        ''
      ]
    ]
      .map((row) => row.join(','))
      .join('\n')

    const blob = new Blob(['\ufeff' + csvContent], {
      type: 'text/csv;charset=utf-8;'
    })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `گزارش-تخصیص-دارایی-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
  }

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner />
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner />
      </div>
    )
  }

  if (error) {
    return (
      <div className="py-20 text-center">
        <p className="mb-4 text-red-600">{error}</p>
        <Button onClick={() => router.refresh()}>تلاش مجدد</Button>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-20 text-center">
        <p className="mb-4 text-muted-foreground">
          داده‌ای برای نمایش وجود ندارد
        </p>
        <Button asChild>
          <Link href="/dashboard">بازگشت به داشبورد</Link>
        </Button>
      </div>
    )
  }

  const hasAssets = Object.keys(data.assetSummary || {}).length > 0

  return (
    <main className="space-y-6 print:space-y-4">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center print:hidden">
        <div>
          <h1 className="gradient-text heading-gold text-2xl font-bold sm:text-3xl">
            گزارش تخصیص دارایی
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            آخرین بروزرسانی:{' '}
            {new Date(data.lastUpdated).toLocaleDateString('fa-IR')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleExport} variant="outline" size="sm">
            <Download className="ml-2 h-4 w-4" />
            خروجی CSV
          </Button>
          <Button onClick={handlePrint} variant="outline" size="sm">
            <Printer className="ml-2 h-4 w-4" />
            چاپ
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">
              <ArrowRight className="ml-2 h-4 w-4" />
              بازگشت به داشبورد
            </Link>
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 print:grid-cols-3">
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="mb-1 text-sm text-muted-foreground">
            کل ارزش دارایی‌ها
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatCurrencyIRR(data.totalValue)}
          </div>
        </Card>
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="mb-1 text-sm text-muted-foreground">کل وزن طلا</div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatWeightGram(data.totalWeight)}
          </div>
        </Card>
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="mb-1 text-sm text-muted-foreground">موجودی نقدی</div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatCurrencyIRR(data.cash * 10)}
          </div>
        </Card>
      </div>

      {/* Chart */}
      {hasAssets && chartData.length > 0 && (
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f] print:hidden">
          <h2 className="heading-gold mb-4 text-lg font-semibold">
            نمودار تخصیص دارایی
          </h2>
          <AssetAllocationChart data={chartData} />
        </Card>
      )}

      {/* Detailed Table */}
      {hasAssets ? (
        <Card className="p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <h2 className="heading-gold mb-4 text-lg font-semibold">
            جزئیات تخصیص دارایی
          </h2>
          <AllocationTable summary={tableSummary} unit="weight" />

          {/* Detailed breakdown */}
          <div className="mt-6 overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b dark:border-slate-700">
                  <th className="p-3 text-right text-sm font-semibold text-muted-foreground">
                    نوع دارایی
                  </th>
                  <th className="p-3 text-right text-sm font-semibold text-muted-foreground">
                    وزن (گرم)
                  </th>
                  <th className="p-3 text-right text-sm font-semibold text-muted-foreground">
                    ارزش (ریال)
                  </th>
                  <th className="p-3 text-right text-sm font-semibold text-muted-foreground">
                    قیمت واحد
                  </th>
                  <th className="p-3 text-right text-sm font-semibold text-muted-foreground">
                    درصد
                  </th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(data.assetSummary || {})
                  .map(([symbol, asset]: [string, any]) => ({
                    symbol,
                    name: asset.name || symbol,
                    weight: Number(asset.weight) || 0,
                    value: Number(asset.value) || 0
                  }))
                  .filter((item) => item.weight > 0)
                  .sort((a, b) => b.weight - a.weight)
                  .map((item) => {
                    const percentage =
                      data.totalWeight > 0
                        ? (item.weight / data.totalWeight) * 100
                        : 0
                    return (
                      <tr
                        key={item.symbol}
                        className="border-b hover:bg-muted/50 dark:border-slate-700 dark:hover:bg-slate-800/50"
                      >
                        <td className="p-3 text-sm font-medium">{item.name}</td>
                        <td className="p-3 text-left text-sm">
                          {item.weight.toLocaleString('fa-IR')}
                        </td>
                        <td className="p-3 text-left text-sm">
                          {formatCurrencyIRR(item.value)}
                        </td>
                        <td className="p-3 text-left text-sm">
                          {item.weight > 0
                            ? formatCurrencyIRR(item.value / item.weight)
                            : '0'}
                        </td>
                        <td className="p-3 text-left text-sm">
                          {percentage.toFixed(2)}%
                        </td>
                      </tr>
                    )
                  })}
                <tr className="border-t-2 border-amber-600 bg-amber-50/50 font-semibold dark:border-amber-500 dark:bg-amber-950/20">
                  <td className="p-3 text-sm">جمع کل</td>
                  <td className="p-3 text-left text-sm">
                    {data.totalWeight.toLocaleString('fa-IR')}
                  </td>
                  <td className="p-3 text-left text-sm">
                    {formatCurrencyIRR(data.totalValue)}
                  </td>
                  <td className="p-3 text-left text-sm">-</td>
                  <td className="p-3 text-left text-sm">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="p-8 text-center dark:border-slate-700 dark:bg-[#0e203f]">
          <p className="mb-4 text-muted-foreground">
            دارایی‌ای برای نمایش وجود ندارد
          </p>
          <Button asChild>
            <Link href="/dashboard">بازگشت به داشبورد</Link>
          </Button>
        </Card>
      )}

      {/* Print styles */}
      <style jsx global>{`
        @media print {
          .print\\:hidden {
            display: none !important;
          }
          .print\\:grid-cols-3 {
            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
          }
          .print\\:space-y-4 > * + * {
            margin-top: 1rem !important;
          }
        }
      `}</style>
    </main>
  )
}
