'use client'
import * as React from 'react'
import { useSession } from 'next-auth/react'
import { usePathname } from 'next/navigation'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { Session } from 'next-auth'

interface Item {
  id: string
  entityType: string
  entityId: string
  status: string
  payload?: any
  createdAt: string
}

function statusLabel(t: string, s: string) {
  if (t === 'TRADE')
    return s === 'EXECUTED' ? 'معامله انجام شد' : 'معامله رد شد'
  if (t === 'DEPOSIT')
    return s === 'CONFIRMED' ? 'واریز تایید شد' : 'واریز رد شد'
  if (t === 'WITHDRAWAL')
    return s === 'APPROVED'
      ? 'برداشت تایید شد'
      : s === 'PAID'
        ? 'برداشت پرداخت شد'
        : 'برداشت رد شد'
  if (t === 'TRANSFER')
    return s === 'COMPLETED' ? 'حواله انجام شد' : 'حواله رد شد'
  return 'به‌روزرسانی درخواست'
}

export default function ResolutionModal({
  session,
  sessionStatus
}: {
  session?: Session | null
  sessionStatus?: 'authenticated' | 'unauthenticated' | 'loading'
}) {
  // Get current path and session
  const pathname = usePathname()
  const { data: sessionData, status: sessionStatusData } = useSession()

  // Use props if available, otherwise use hook data
  const finalSession = session ?? sessionData
  const finalStatus = sessionStatus ?? sessionStatusData ?? 'unauthenticated'

  // Check if on admin route
  const isOnAdminRoute = pathname?.startsWith('/admin') ?? false

  // Check if user is admin
  const role = (finalSession?.user as any)?.role
  const isAdminUser = role === 'ADMIN' || role === 'SUPER_ADMIN'

  const status = finalStatus
  const [open, setOpen] = React.useState(false)
  const [items, setItems] = React.useState<Item[]>([])
  const [loading, setLoading] = React.useState(false)
  const [ackLoading, setAckLoading] = React.useState(false)

  const load = React.useCallback(async () => {
    // ✅ FIXED: Defensive guard against admin routes and admin users
    if (isOnAdminRoute || isAdminUser || status !== 'authenticated') {
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/customer/resolutions', {
        cache: 'no-store'
      })
      const data = await res.json()
      if (data.ok && Array.isArray(data.items) && data.items.length > 0) {
        setItems(data.items)
        setOpen(true)
      } else {
        setItems([])
        setOpen(false)
      }
    } catch {
    } finally {
      setLoading(false)
    }
  }, [status, isOnAdminRoute, isAdminUser])

  React.useEffect(() => {
    // on first login mount, try to load
    load()
  }, [load])

  // ✅ FIXED: If this is an admin user OR on an admin route, do not render anything
  // Hooks must be declared before any conditional returns.
  if (isOnAdminRoute || isAdminUser) {
    return null
  }

  const acknowledge = async () => {
    if (!items.length) {
      setOpen(false)
      return
    }
    setAckLoading(true)
    try {
      const res = await fetch('/api/customer/resolutions/ack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: items.map((i) => i.id) })
      })
      const data = await res.json().catch(() => ({}))
      if (data?.ok) {
        setOpen(false)
        setItems([])
      }
    } catch {
    } finally {
      setAckLoading(false)
    }
  }

  if (loading) return null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>به‌روزرسانی درخواست‌های شما</DialogTitle>
          <DialogDescription>
            نتیجه آخرین درخواست‌های شما به شرح زیر است:
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[50vh] space-y-3 overflow-y-auto pe-1">
          {items.map((it) => {
            const p = it.payload || {}
            const title = statusLabel(it.entityType, it.status)
            return (
              <div
                key={it.id}
                className="rounded-md border p-3 dark:border-slate-700"
              >
                <div className="mb-1 flex items-center justify-between">
                  <div className="text-sm font-medium">{title}</div>
                  <Badge variant="outline" className="text-xs">
                    {it.entityType}
                  </Badge>
                </div>
                <div className="space-y-1 text-xs text-muted-foreground">
                  {p.productName && (
                    <div>
                      کالا: <span className="font-medium">{p.productName}</span>
                    </div>
                  )}
                  {typeof p.productAmount === 'number' && (
                    <div>
                      مقدار:{' '}
                      <span className="font-medium">{p.productAmount} گرم</span>
                    </div>
                  )}
                  {p.side && (
                    <div>
                      سمت:{' '}
                      <span className="font-medium">
                        {p.side === 'BUY' ? 'خرید' : 'فروش'}
                      </span>
                    </div>
                  )}
                  {typeof p.amount === 'number' && (
                    <div>
                      مبلغ:{' '}
                      <span className="font-medium">
                        {Number(p.amount).toLocaleString('fa-IR')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <DialogFooter>
          <Button onClick={acknowledge} disabled={ackLoading}>
            {ackLoading ? 'در حال ثبت...' : 'باشه'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
