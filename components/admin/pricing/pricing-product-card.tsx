'use client'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  type ProductWithPrice,
  formatPrice,
  toFaUnit,
  getV2Status,
  toFaV2Status,
  toFaSource,
  formatDate,
  canMutate,
  getScheduleStatus,
  toFaScheduleStatus
} from './pricing-helpers'

interface Props {
  data: ProductWithPrice
  role?: string
  onQuickEdit: (productId: string) => void
  onAdvanced: (productId: string) => void
  onHistory: (productId: string) => void
  onActivate: (id: string) => void
  onArchive: (id: string) => void
}

export function PricingProductCard({
  data,
  role,
  onQuickEdit,
  onAdvanced,
  onHistory,
  onActivate,
  onArchive
}: Props) {
  const { product, activePriceSet, effectivePrices } = data
  const v2Status = getV2Status(activePriceSet)
  const v2StatusInfo = toFaV2Status(v2Status)
  const allowMutation = canMutate(role)
  const scheduleStatus = getScheduleStatus(activePriceSet)

  function scheduleColor(s: string) {
    switch (s) {
      case 'expired': return 'text-red-500'
      case 'scheduled': return 'text-amber-500'
      case 'active': return 'text-green-600'
      default: return 'text-muted-foreground'
    }
  }

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4">
        {/* Header */}
        <div className="mb-3 flex items-start justify-between">
          <div>
            <h3 className="text-base font-bold text-foreground">
              {product.name}
            </h3>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
              <span>{product.symbol}</span>
              {product.unit && <span>• {toFaUnit(product.unit)}</span>}
              {product.category && <span>• {product.category}</span>}
            </div>
          </div>
          <Badge className={`${v2StatusInfo.color} border-0`}>
            {v2StatusInfo.label}
          </Badge>
        </div>

        {/* Scheduling Status Indicator */}
        {activePriceSet && scheduleStatus !== 'active' && (
          <div className={`mb-2 text-xs font-medium ${scheduleColor(scheduleStatus)}`}>
            {toFaScheduleStatus(scheduleStatus)}
            {scheduleStatus === 'expired' && ' — بازه اعتبار این نسخه به پایان رسیده است'}
            {scheduleStatus === 'scheduled' && activePriceSet.startsAt && ` — شروع: ${formatDate(activePriceSet.startsAt)}`}
          </div>
        )}

        {/* V2 Price Set Info */}
        {activePriceSet ? (
          <div className="mb-3 space-y-1">
            <div className="flex items-center justify-between rounded-lg bg-green-50 p-2 dark:bg-green-900/20">
              <span className="text-xs font-medium text-green-700 dark:text-green-400">
                قیمت فروش به مشتری
              </span>
              <span className="text-sm font-bold text-green-800 dark:text-green-300">
                {formatPrice(activePriceSet.sellToCustomerPrice)}
                <span className="mr-1 text-xs font-normal text-muted-foreground">تومان</span>
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-amber-50 p-2 dark:bg-amber-900/20">
              <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                قیمت خرید از مشتری
              </span>
              <span className="text-sm font-bold text-amber-800 dark:text-amber-300">
                {formatPrice(activePriceSet.buyFromCustomerPrice)}
                <span className="mr-1 text-xs font-normal text-muted-foreground">تومان</span>
              </span>
            </div>
          </div>
        ) : (
          <div className="mb-3 rounded-lg bg-slate-50 p-2 text-center text-xs text-muted-foreground dark:bg-slate-800/50">
            قیمت V2 تعریف نشده است
          </div>
        )}

        {/* Effective / fallback prices */}
        {v2Status !== 'active' && (
          <div className="mb-3 rounded-lg border border-dashed border-amber-200 bg-amber-50/50 p-2 dark:border-amber-700/50 dark:bg-amber-900/10">
            <div className="mb-1 text-xs text-muted-foreground">قیمت fallback قدیمی:</div>
            <div className="flex justify-between text-xs">
              <span>
                فروش:{' '}
                <span className="font-medium text-green-700 dark:text-green-400">
                  {formatPrice(effectivePrices?.buy)}
                </span>
              </span>
              <span>
                خرید:{' '}
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  {formatPrice(effectivePrices?.sell)}
                </span>
              </span>
            </div>
          </div>
        )}

        {/* Meta */}
        {activePriceSet && (
          <div className="mb-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span>نوع: {toFaSource(activePriceSet.pricingSource)}</span>
            <span>وضعیت: {activePriceSet.status}</span>
            {activePriceSet.updatedAt && (
              <span>بروزرسانی: {formatDate(activePriceSet.updatedAt)}</span>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-700/50">
          <Button size="sm" variant="default" onClick={() => onQuickEdit(product.id)} disabled={!allowMutation}>
            ویرایش سریع
          </Button>
          <Button size="sm" variant="outline" onClick={() => onAdvanced(product.id)}>
            تنظیمات پیشرفته
          </Button>
          <Button size="sm" variant="outline" onClick={() => onHistory(product.id)}>
            تاریخچه
          </Button>
          {activePriceSet && !activePriceSet.active && allowMutation && (
            <Button size="sm" variant="secondary" onClick={() => onActivate(activePriceSet.id)}>
              فعال‌سازی
            </Button>
          )}
          {activePriceSet && activePriceSet.status !== 'ARCHIVED' && allowMutation && (
            <Button size="sm" variant="outline" className="text-red-600" onClick={() => onArchive(activePriceSet.id)}>
              آرشیو
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
