'use client'

import * as React from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

interface CustomerInfo {
  id: string
  firstName: string | null
  lastName: string | null
  phone: string | null
  isActive: boolean
  frozen: boolean
  createdAt: string
}

interface AccountStatus {
  cashBalance: number
  debt: number
  debtMode: string
  assetBalances: Record<string, number>
  pendingRequests: {
    deposits: number
    withdrawals: number
    transfers: number
    trades: number
  }
}

interface AccountStatusResponse {
  ok: boolean
  requestId: string
  requestType: string
  requestAmount: number
  requestMeta: Record<string, unknown>
  customer: CustomerInfo
  accountStatus: AccountStatus
  notices: string[]
}

interface CustomerAccountStatusModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  requestId: string
  requestType: string
}

export function CustomerAccountStatusModal({
  open,
  onOpenChange,
  requestId,
  requestType
}: CustomerAccountStatusModalProps) {
  const [data, setData] = React.useState<AccountStatusResponse | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open) return
    setLoading(true)
    setError(null)
    setData(null)

    fetch(`/api/admin/requests/${requestId}/account-status`)
      .then((res) => res.json())
      .then((json: AccountStatusResponse) => {
        if (!json.ok) {
          setError(json.error || 'خطا در دریافت اطلاعات')
          return
        }
        setData(json)
      })
      .catch(() => setError('خطا در ارتباط با سرور'))
      .finally(() => setLoading(false))
  }, [open, requestId])

  const customerName = data?.customer
    ? [data.customer.firstName, data.customer.lastName]
        .filter(Boolean)
        .join(' ') || data.customer.phone || 'نامشخص'
    : ''

  const requestTypeLabel: Record<string, string> = {
    DEPOSIT: 'واریز',
    WITHDRAWAL: 'برداشت',
    TRANSFER: 'انتقال',
    TRADE: 'خرید/فروش'
  }

  const formatCurrency = (v: number) =>
    v.toLocaleString('fa-IR')

  const formatGram = (v: number) =>
    v % 1 === 0 ? v.toLocaleString('fa-IR') : v.toFixed(4)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-right">وضعیت حساب کاربر</DialogTitle>
          <DialogDescription className="text-right text-muted-foreground">
            اطلاعات حساب کاربر مربوط به درخواست {requestTypeLabel[requestType] || requestType}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-1">
          {loading && (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <span className="ml-2 inline-block size-5 animate-spin rounded-full border-2 border-current border-t-transparent"></span>
              در حال دریافت اطلاعات...
            </div>
          )}

          {error && !loading && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
              {error}
            </div>
          )}

          {!data && !loading && !error && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              اطلاعاتی برای نمایش وجود ندارد
            </div>
          )}

          {data && !loading && (
            <div className="space-y-4">
              {data.customer && (
                <div className="rounded-lg border p-3">
                  <h4 className="mb-2 text-xs font-semibold text-muted-foreground">
                    اطلاعات مشتری
                  </h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">نام</span>
                      <span className="font-medium">{customerName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">تلفن</span>
                      <span className="font-medium" dir="ltr">
                        {data.customer.phone || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">وضعیت</span>
                      <span className="font-medium">
                        {data.customer.isActive
                          ? data.customer.frozen
                            ? 'مسدود'
                            : 'فعال'
                          : 'غیرفعال'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-lg border p-3">
                <h4 className="mb-2 text-xs font-semibold text-muted-foreground">
                  وضعیت مالی (تومان)
                </h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">موجودی نقد</span>
                    <span className="font-medium text-green-700 dark:text-green-400">
                      {formatCurrency(data.accountStatus.cashBalance)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">بدهی</span>
                    <span
                      className={`font-medium ${
                        Number(data.accountStatus.debt) > 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-green-700 dark:text-green-400'
                      }`}
                    >
                      {formatCurrency(data.accountStatus.debt)}
                    </span>
                  </div>
                </div>
              </div>

              {Object.keys(data.accountStatus.assetBalances).length > 0 && (
                <div className="rounded-lg border p-3">
                  <h4 className="mb-2 text-xs font-semibold text-muted-foreground">
                    دارایی‌ها (گرم)
                  </h4>
                  <div className="space-y-1 text-sm">
                    {Object.entries(data.accountStatus.assetBalances).map(
                      ([symbol, balance]) => (
                        <div key={symbol} className="flex justify-between">
                          <span className="text-muted-foreground">
                            {symbol}
                          </span>
                          <span className="font-medium">
                            {formatGram(balance)}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {data.accountStatus.pendingRequests && (
                <div className="rounded-lg border p-3">
                  <h4 className="mb-2 text-xs font-semibold text-muted-foreground">
                    درخواست‌های در انتظار
                  </h4>
                  <div className="space-y-1 text-sm">
                    {[
                      { key: 'deposits', label: 'واریز' },
                      { key: 'withdrawals', label: 'برداشت' },
                      { key: 'transfers', label: 'انتقال' },
                      { key: 'trades', label: 'خرید/فروش' }
                    ].map(({ key, label }) => {
                      const count =
                        data.accountStatus.pendingRequests[
                          key as keyof typeof data.accountStatus.pendingRequests
                        ]
                      return (
                        <div key={key} className="flex justify-between">
                          <span className="text-muted-foreground">{label}</span>
                          <span className="font-medium">{count}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {data.notices.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-900/20">
                  <h4 className="mb-2 text-xs font-semibold text-amber-800 dark:text-amber-400">
                    هشدارها
                  </h4>
                  <ul className="space-y-1">
                    {data.notices.map((notice, i) => (
                      <li
                        key={i}
                        className="text-xs text-amber-700 dark:text-amber-400"
                      >
                        {notice}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            بستن
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
