'use client'
import * as React from 'react'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogClose
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import {
  formatPrice,
  formatDate,
  toFaSource,
  toFaStatus
} from './pricing-helpers'
import type { PriceSetV2Item } from './pricing-helpers'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  productId: string | null
  onActivate: (id: string) => void
  onArchive: (id: string) => void
}

export function PriceSetHistoryDialog({
  open,
  onOpenChange,
  productId,
  onActivate: parentActivate,
  onArchive: parentArchive
}: Props) {
  const { toast } = useToast()
  const [loading, setLoading] = React.useState(false)
  const [history, setHistory] = React.useState<PriceSetV2Item[]>([])

  React.useEffect(() => {
    if (open && productId) {
      loadHistory()
    }
  }, [open, productId])

  async function loadHistory() {
    if (!productId) return
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/pricing/v2/product/${productId}/history`)
      const json = await res.json()
      if (res.ok && json.ok) {
        setHistory(json.items || [])
      } else {
        toast({ title: 'خطا', description: json.error || 'خطا در دریافت تاریخچه', variant: 'destructive' as any })
      }
    } catch {
      toast({ title: 'خطا', description: 'خطا در ارتباط با سرور', variant: 'destructive' as any })
    } finally {
      setLoading(false)
    }
  }

  async function handleActivate(id: string) {
    try {
      const res = await fetch(`/api/admin/pricing/v2/${id}/activate`, { method: 'POST' })
      const json = await res.json()
      if (res.ok && json.ok) {
        toast({ title: 'موفق', description: 'قیمت فعال شد.' })
        parentActivate(id)
        await loadHistory()
      } else {
        toast({ title: 'خطا', description: json.error || 'خطا در فعال‌سازی', variant: 'destructive' as any })
      }
    } catch {
      toast({ title: 'خطا', description: 'خطا در ارتباط با سرور', variant: 'destructive' as any })
    }
  }

  async function handleArchive(id: string) {
    try {
      const res = await fetch(`/api/admin/pricing/v2/${id}/archive`, { method: 'POST' })
      const json = await res.json()
      if (res.ok && json.ok) {
        toast({ title: 'موفق', description: 'قیمت بایگانی شد.' })
        parentArchive(id)
        await loadHistory()
      } else {
        toast({ title: 'خطا', description: json.error || 'خطا در بایگانی', variant: 'destructive' as any })
      }
    } catch {
      toast({ title: 'خطا', description: 'خطا در ارتباط با سرور', variant: 'destructive' as any })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogTitle className="text-lg font-bold">
          تاریخچه قیمت‌ها
        </DialogTitle>

        {loading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            در حال بارگذاری...
          </div>
        ) : history.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            تاریخچه‌ای یافت نشد
          </div>
        ) : (
          <div className="space-y-2">
            {/* Mobile: card layout */}
            <div className="hidden max-sm:block">
              {history.map((item) => (
                <div key={item.id} className="rounded-lg border p-3 text-sm">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="font-medium">نسخه {item.version}</span>
                    <span className={`text-xs ${item.active ? 'text-green-600' : 'text-muted-foreground'}`}>
                      {item.active ? 'فعال' : 'غیرفعال'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                    <span>فروش: {formatPrice(item.sellToCustomerPrice)}</span>
                    <span>خرید: {formatPrice(item.buyFromCustomerPrice)}</span>
                    <span>نوع: {toFaSource(item.pricingSource)}</span>
                    <span>وضعیت: {toFaStatus(item.status)}</span>
                    <span className="col-span-2">بروزرسانی: {formatDate(item.updatedAt)}</span>
                  </div>
                  <div className="mt-2 flex gap-1">
                    {!item.active && item.status !== 'ARCHIVED' && (
                      <Button size="sm" variant="secondary" onClick={() => handleActivate(item.id)}>
                        فعال‌سازی
                      </Button>
                    )}
                    {item.status !== 'ARCHIVED' && (
                      <Button size="sm" variant="outline" className="text-red-600" onClick={() => handleArchive(item.id)}>
                        آرشیو
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop: table layout */}
            <div className="overflow-x-auto max-sm:hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-xs text-muted-foreground">
                    <th className="px-2 py-1 text-right">نسخه</th>
                    <th className="px-2 py-1 text-right">قیمت فروش</th>
                    <th className="px-2 py-1 text-right">قیمت خرید</th>
                    <th className="px-2 py-1 text-right">پایه</th>
                    <th className="px-2 py-1 text-right">نوع</th>
                    <th className="px-2 py-1 text-right">وضعیت</th>
                    <th className="px-2 py-1 text-right">فعال</th>
                    <th className="px-2 py-1 text-right">بروزرسانی</th>
                    <th className="px-2 py-1 text-right">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr key={item.id} className="border-b last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="px-2 py-2 font-medium">{item.version}</td>
                      <td className="px-2 py-2">{formatPrice(item.sellToCustomerPrice)}</td>
                      <td className="px-2 py-2">{formatPrice(item.buyFromCustomerPrice)}</td>
                      <td className="px-2 py-2">{formatPrice(item.basePrice)}</td>
                      <td className="px-2 py-2 text-xs">{toFaSource(item.pricingSource)}</td>
                      <td className="px-2 py-2 text-xs">{toFaStatus(item.status)}</td>
                      <td className="px-2 py-2">{item.active ? '✓' : '—'}</td>
                      <td className="px-2 py-2 text-xs">{formatDate(item.updatedAt)}</td>
                      <td className="px-2 py-2">
                        <div className="flex gap-1">
                          {!item.active && item.status !== 'ARCHIVED' && (
                            <Button size="sm" variant="secondary" onClick={() => handleActivate(item.id)}>
                              فعال‌سازی
                            </Button>
                          )}
                          {item.status !== 'ARCHIVED' && (
                            <Button size="sm" variant="outline" className="text-red-600" onClick={() => handleArchive(item.id)}>
                              آرشیو
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <DialogClose asChild>
            <Button variant="outline">بستن</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
