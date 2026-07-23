'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Badge } from '@/components/ui/badge'
import { formatDateJalali } from '@/lib/format'
import {
  ChevronDown,
  ChevronUp,
  Package,
  TrendingUp,
  Calendar,
  DollarSign
} from 'lucide-react'

interface CustomerInventoryProps {
  className?: string
  initialItems?: any[]
  initialSummary?: any
}

export function CustomerInventory({
  className,
  initialItems,
  initialSummary
}: CustomerInventoryProps) {
  // ✅ FIXED: استفاده از initial data فقط برای نمایش اولیه، سپس refresh
  const [inventory, setInventory] = React.useState<any[]>(
    () => initialItems ?? []
  )
  const [summary, setSummary] = React.useState<any>(
    () => initialSummary ?? null
  )
  const [loading, setLoading] = React.useState(false) // همیشه false شروع می‌شود چون initial data داریم
  const [error, setError] = React.useState<string | null>(null)
  const [expandedItems, setExpandedItems] = React.useState<Set<string>>(
    new Set()
  )
  const [mounted, setMounted] = React.useState(false)

  const toFaUnit = (unit?: string) => {
    switch (unit) {
      case 'GRAM':
        return 'گرم'
      case 'PIECE':
        return 'عدد'
      case 'MESGHAL':
        return 'مثقال'
      default:
        return 'گرم'
    }
  }

  const loadInventory = async () => {
    setLoading(true)
    setError(null)
    try {
      // ✅ FIXED: اضافه کردن timestamp برای جلوگیری از cache
      const response = await fetch(`/api/dashboard/inventory?t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache'
        }
      })
      const data = await response.json()

      if (data.ok) {
        setInventory(data.items || [])
        setSummary(data.summary || null)
      } else {
        setError('خطا در بارگذاری موجودی')
      }
    } catch (err) {
      setError('خطا در بارگذاری موجودی')
      console.error('Inventory load error:', err)
    } finally {
      setLoading(false)
    }
  }

  const toggleExpanded = (productId: string) => {
    const newExpanded = new Set(expandedItems)
    if (newExpanded.has(productId)) {
      newExpanded.delete(productId)
    } else {
      newExpanded.add(productId)
    }
    setExpandedItems(newExpanded)
  }

  React.useEffect(() => {
    setMounted(true)
    // ✅ FIXED: بعد از mount، داده‌های جدید را load کنیم
    // initial data فقط برای نمایش اولیه استفاده می‌شود
    const timer = setTimeout(() => {
      loadInventory()
    }, 100) // کمی delay برای اطمینان از mount شدن

    return () => clearTimeout(timer)
  }, []) // فقط یک بار در mount

  if (loading) {
    return (
      <Card className={`p-6 ${className}`}>
        <div className="flex h-32 items-center justify-center">
          <Spinner />
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className={`p-6 ${className}`}>
        <div className="text-center">
          <div className="mb-2 text-red-600">{error}</div>
          <Button onClick={loadInventory} variant="outline" size="sm">
            تلاش مجدد
          </Button>
        </div>
      </Card>
    )
  }

  if (inventory.length === 0) {
    return (
      <Card className={`p-6 ${className}`}>
        <div className="mb-4 flex items-center gap-2">
          <Package className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-lg font-semibold">موجودی محصولات</h3>
        </div>
        <div className="py-8 text-center text-muted-foreground">
          <Package className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
          <div className="text-sm">هیچ محصولی در موجودی شما نیست</div>
          <div className="mt-1 text-xs">برای شروع، محصولی خریداری کنید</div>
        </div>
      </Card>
    )
  }

  return (
    <Card className={`hover-golden p-6 ${className}`}>
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Package className="text-gold-600 h-5 w-5" />
          <h3 className="text-lg font-semibold">موجودی محصولات</h3>
          {summary && (
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs">
                {summary.totalItems} محصول
              </Badge>
              {/* ✅ UX: توضیح کوتاه درباره موجودی منفی در سطح کل */}
              {summary.totalQuantity < 0 && (
                <span className="text-[11px] text-red-600 dark:text-red-300">
                  موجودی منفی به‌معنای بدهی وزنی شما در مجموع محصولات است.
                </span>
              )}
            </div>
          )}
        </div>
        <Button
          onClick={loadInventory}
          variant="outline"
          size="sm"
          className="btn-golden-hover"
        >
          بروزرسانی
        </Button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="mb-4 grid grid-cols-1 gap-3 sm:mb-6 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {(() => {
            const isTotalNegative = summary.totalQuantity < 0
            const isTotalZero = summary.totalQuantity === 0
            const totalQuantityBg = isTotalNegative
              ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
              : isTotalZero
                ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800'
                : 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
            const totalQuantityText = isTotalNegative
              ? 'text-red-600 dark:text-red-400'
              : isTotalZero
                ? 'text-orange-600 dark:text-orange-400'
                : 'text-green-600 dark:text-green-400'
            const totalQuantityLabel = isTotalNegative
              ? 'text-red-800 dark:text-red-200'
              : isTotalZero
                ? 'text-orange-800 dark:text-orange-200'
                : 'text-green-800 dark:text-green-200'

            return (
              <>
                <div
                  className={`${totalQuantityBg} rounded-lg border p-3 sm:p-4`}
                >
                  <div className="flex items-center gap-2">
                    <Package className={`h-4 w-4 ${totalQuantityText}`} />
                    <span
                      className={`text-xs font-medium sm:text-sm ${totalQuantityLabel}`}
                    >
                      {isTotalNegative ? 'کل بدهی وزنی' : 'کل موجودی'}
                    </span>
                  </div>
                  <div
                    className={`text-lg font-bold sm:text-xl lg:text-2xl ${totalQuantityText} mt-1`}
                  >
                    {isTotalNegative ? '-' : ''}
                    {Math.abs(summary.totalQuantity).toLocaleString('fa-IR')}
                  </div>
                  <div className={`text-xs ${totalQuantityText} mt-1`}>
                    واحد
                  </div>
                </div>

                <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-900/20 sm:p-4">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-blue-600" />
                    <span className="text-xs font-medium text-blue-800 dark:text-blue-200 sm:text-sm">
                      ارزش بازار دارایی‌ها (تقریبی)
                    </span>
                  </div>
                  <div className="mt-1 text-lg font-bold text-blue-600 sm:text-xl lg:text-2xl">
                    {Math.floor(summary.totalValue / 10).toLocaleString(
                      'fa-IR'
                    )}
                  </div>
                  <div className="mt-1 text-xs text-blue-600">تومان</div>
                </div>
              </>
            )
          })()}

          <div className="rounded-lg border border-purple-200 bg-purple-50 p-3 dark:border-purple-800 dark:bg-purple-900/20 sm:p-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-purple-600" />
              <span className="text-xs font-medium text-purple-800 dark:text-purple-200 sm:text-sm">
                تعداد محصولات
              </span>
            </div>
            <div className="mt-1 text-lg font-bold text-purple-600 sm:text-xl lg:text-2xl">
              {summary.totalItems}
            </div>
            <div className="mt-1 text-xs text-purple-600">انواع مختلف</div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {inventory.map((item: any) => {
          const isExpanded = expandedItems.has(item.productId)
          const hasTrades = item.recentTrades && item.recentTrades.length > 0
          const quantity = Number(item.quantity || 0)
          const isNegativeQuantity = quantity < 0

          return (
            <div
              key={item.productId}
              className="bg-card overflow-hidden rounded-lg border"
            >
              {/* Main Item Header */}
              <div
                className="flex cursor-pointer flex-col gap-3 p-4 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between"
                onClick={() => toggleExpanded(item.productId)}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3">
                    <div className="space-y-1">
                      <div className="text-lg font-semibold">
                        {item.product?.name || 'محصول نامشخص'}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{item.product?.symbol || 'N/A'}</span>
                        <span>•</span>
                        <span>{item.product?.category || 'عمومی'}</span>
                        {item.product?.productType && (
                          <>
                            <span>•</span>
                            <Badge variant="outline" className="text-xs">
                              {item.product.productType}
                            </Badge>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:flex-nowrap sm:justify-end sm:gap-4">
                  <div className="text-right">
                    {(() => {
                      const isNegative = quantity < 0
                      const isZero = quantity === 0
                      const quantityColor = isNegative
                        ? 'text-red-600 dark:text-red-400'
                        : isZero
                          ? 'text-orange-600 dark:text-orange-400'
                          : 'text-green-600 dark:text-green-400'

                      return (
                        <>
                          {/* نمایش مقدار به صورت قدرمطلق بدون علامت منفی؛ رنگ همچنان وضعیت را نشان می‌دهد */}
                          <div
                            className={`text-2xl font-bold ${quantityColor}`}
                          >
                            {Math.abs(quantity).toLocaleString('fa-IR')}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {toFaUnit(item.product?.unit)}
                          </div>
                        </>
                      )
                    })()}
                  </div>

                  <div className="text-right">
                    {item.averagePrice > 0 && item.quantity > 0 && (
                      <>
                        <div className="text-lg font-semibold text-blue-600">
                          {item.averagePrice.toLocaleString('fa-IR')}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          میانگین قیمت خرید
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {hasTrades && (
                      <Badge variant="secondary" className="text-xs">
                        {item.tradeCount} معامله
                      </Badge>
                    )}
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </div>

              {/* Expanded Details */}
              {isExpanded && hasTrades && (
                <div className="border-t bg-muted/30 p-4">
                  <div className="space-y-4">
                    <div className="mb-3 flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium">تاریخچه</span>
                    </div>

                    <div className="space-y-2">
                      {item.recentTrades.map((trade: any, index: number) => {
                        const isBuy = trade.side === 'BUY'
                        const sideColor = isBuy
                          ? 'text-green-600'
                          : 'text-red-600'
                        const sideBg = isBuy
                          ? 'bg-green-50 dark:bg-green-900/20'
                          : 'bg-red-50 dark:bg-red-900/20'
                        const sideBorder = isBuy
                          ? 'border-green-200 dark:border-green-800'
                          : 'border-red-200 dark:border-red-800'

                        return (
                          <div
                            key={trade.id || index}
                            className={`flex items-center justify-between rounded-lg border p-3 ${sideBg} ${sideBorder}`}
                          >
                            <div className="flex-1 space-y-1">
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant={isBuy ? 'default' : 'destructive'}
                                  className="text-xs"
                                >
                                  {isBuy ? 'خرید' : 'فروش'}
                                </Badge>
                                <div
                                  className={`text-sm font-medium ${sideColor}`}
                                >
                                  {Number(trade.quantity).toLocaleString(
                                    'fa-IR'
                                  )}{' '}
                                  {toFaUnit(trade.product?.unit)}
                                </div>
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {trade.executedAt
                                  ? formatDateJalali(new Date(trade.executedAt))
                                  : 'نامشخص'}
                              </div>
                            </div>
                            <div className="text-right">
                              <div
                                className={`text-sm font-semibold ${sideColor}`}
                              >
                                {Number(trade.price).toLocaleString('fa-IR')}{' '}
                                تومان
                              </div>
                              <div className="text-xs text-muted-foreground">
                                کل:{' '}
                                {(
                                  Number(trade.quantity) * Number(trade.price)
                                ).toLocaleString('fa-IR')}{' '}
                                تومان
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    {item.tradeCount > 10 && (
                      <div className="text-center text-xs text-muted-foreground">
                        و {item.tradeCount - 10} معامله دیگر...
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}
