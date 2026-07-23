'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { CustomerAccountStatusModal } from '@/components/admin/customer-account-status-modal'

interface Request {
  id: string
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'TRADE'
  amount: number
  quantity?: number
  currency: 'IRR' | 'USD'
  status: string
  unifiedStatus?: string
  createdAt: string
  user?: {
    id: string
    firstName?: string | null
    lastName?: string | null
    phone?: string | null
  }
  fromUser?: {
    id: string
    firstName?: string | null
    lastName?: string | null
    phone?: string | null
  }
  toUser?: {
    id: string
    firstName?: string | null
    lastName?: string | null
    phone?: string | null
  }
  product?: {
    id: string
    name: string
    symbol: string
  }
  side?: 'BUY' | 'SELL'
  price?: number
  reference?: string
  bankAccount?: string
  note?: string
  receiptUrl?: string
  meta?: any
  settlementMode?: 'CASH' | 'CREDIT'
}

interface RequestCardsProps {
  requests: Request[]
  onAction?: (
    requestId: string,
    action: 'approve' | 'reject',
    type: string
  ) => void
  onDismiss?: (requestId: string) => void
}

// ✅ FIXED: استفاده از React.memo برای جلوگیری از re-renders غیرضروری
export const RequestCards = React.memo(function RequestCards({
  requests,
  onAction,
  onDismiss
}: RequestCardsProps) {
  const [confirmationDialog, setConfirmationDialog] = React.useState<{
    open: boolean
    requestId: string
    action: 'approve' | 'reject'
    type: string
    user: string
    amount: string
  }>({
    open: false,
    requestId: '',
    action: 'approve',
    type: '',
    user: '',
    amount: ''
  })
  const [accountStatusModal, setAccountStatusModal] = React.useState<{
    open: boolean
    requestId: string
    requestType: string
  }>({ open: false, requestId: '', requestType: '' })
  const [loading, setLoading] = React.useState(false)
  const [mounted, setMounted] = React.useState(false)
  const [now, setNow] = React.useState(() => Date.now())
  // Track requests that are being processed to prevent showing expired badge during processing
  const [processingRequestIds, setProcessingRequestIds] = React.useState<Set<string>>(new Set())

  // Mount flag برای جلوگیری از mismatch در SSR/CSR
  React.useEffect(() => {
    setMounted(true)
  }, [])

  // به‌روزرسانی هر چند ثانیه برای تایم‌لاین انقضای درخواست‌ها
  React.useEffect(() => {
    // اگر هیچ درخواست در انتطار نداریم، تایمر لازم نیست
    const hasPending = requests.some((r) => r.status === 'PENDING')
    if (!hasPending) return

    const updateNow = () => setNow(Date.now())
    updateNow()
    const id = window.setInterval(updateNow, 5000)
    return () => window.clearInterval(id)
  }, [requests])
  // ✅ FIXED: Memoize getTypeInfo برای جلوگیری از re-create در هر render
  const getTypeInfo = React.useCallback((type: string) => {
    switch (type) {
      case 'DEPOSIT':
        return {
          label: 'واریز',
          icon: '💰',
          color:
            'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-600/30',
          textColor: 'text-green-700 dark:text-green-400'
        }
      case 'WITHDRAWAL':
        return {
          label: 'برداشت',
          icon: '💸',
          color:
            'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-600/30',
          textColor: 'text-red-700 dark:text-red-400'
        }
      case 'TRANSFER':
        return {
          label: 'حواله',
          icon: '🔄',
          color:
            'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-600/30',
          textColor: 'text-blue-700 dark:text-blue-400'
        }
      case 'TRADE':
        return {
          label: 'معامله',
          icon: '⚖️',
          color:
            'bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-600/30',
          textColor: 'text-amber-700 dark:text-amber-400'
        }
      default:
        return {
          label: 'نامشخص',
          icon: '❓',
          color:
            'bg-gray-50 border-gray-200 dark:bg-gray-900/20 dark:border-gray-600/30',
          textColor: 'text-gray-700 dark:text-gray-400'
        }
    }
  }, [])

  const getStatusBadge = React.useCallback((status: string) => {
    switch (status) {
      case 'PENDING':
        return (
          <Badge
            variant="outline"
            className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
          >
            در انتظار
          </Badge>
        )
      case 'APPROVED':
        return (
          <Badge
            variant="outline"
            className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
          >
            تایید شده
          </Badge>
        )
      case 'CONFIRMED':
        return (
          <Badge
            variant="outline"
            className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
          >
            تایید شده
          </Badge>
        )
      case 'EXECUTED':
        return (
          <Badge
            variant="outline"
            className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
          >
            انجام شده
          </Badge>
        )
      case 'COMPLETED':
        return (
          <Badge
            variant="outline"
            className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
          >
            تکمیل شده
          </Badge>
        )
      case 'PAID':
        return (
          <Badge
            variant="outline"
            className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
          >
            پرداخت شده
          </Badge>
        )
      case 'REJECTED':
        return (
          <Badge
            variant="outline"
            className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
          >
            رد شده
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }, [])

  const formatAmount = React.useCallback(
    (amount: number, currency: string) => {
      return `${amount.toLocaleString('fa-IR')} ${currency === 'IRR' ? 'تومان' : 'دلار'}`
    },
    []
  )

  const formatTradeQuantity = React.useCallback((quantity?: number) => {
    const qty = typeof quantity === 'number' ? quantity : 0
    return `${qty.toLocaleString('fa-IR')} گرم`
  }, [])

  const formatUser = React.useCallback((user: any) => {
    if (!user) return 'نامشخص'
    const name = [user.firstName, user.lastName].filter(Boolean).join(' ')
    return name || user.phone || 'کاربر'
  }, [])

  const formatDate = React.useCallback((dateString: string) => {
    return new Date(dateString).toLocaleString('fa-IR')
  }, [])

  const handleActionClick = React.useCallback(
    (request: Request, action: 'approve' | 'reject') => {
      const typeInfo = getTypeInfo(request.type)
      const user =
        request.type === 'TRANSFER' && request.fromUser && request.toUser
          ? `${formatUser(request.fromUser)} → ${formatUser(request.toUser)}`
          : request.user
            ? formatUser(request.user)
            : 'نامشخص'

      let amountText = formatAmount(
        request.amount,
        request.currency
      )

      if (request.type === 'TRADE') {
        amountText = formatAmount(request.amount, request.currency)
      }
      if (
        request.type === 'TRADE' &&
        typeof request.price === 'number' &&
        typeof request.quantity === 'number'
      ) {
        const totalAmount = request.amount
        amountText = `${request.quantity.toLocaleString('fa-IR')} گرم × ${request.price.toLocaleString('fa-IR')} تومان = ${totalAmount.toLocaleString('fa-IR')} تومان`
      }

      setConfirmationDialog({
        open: true,
        requestId: request.id,
        action,
        type: request.type,
        user,
        amount: amountText
      })
    },
    [getTypeInfo, formatUser, formatAmount]
  )

  const handleConfirmAction = React.useCallback(async () => {
    if (!onAction) return

    // Mark request as processing to prevent showing expired badge
    setProcessingRequestIds((prev) => new Set([...prev, confirmationDialog.requestId]))
    setLoading(true)
    try {
      await onAction(
        confirmationDialog.requestId,
        confirmationDialog.action,
        confirmationDialog.type
      )
    } finally {
      setLoading(false)
      // Remove from processing set after a short delay (request should be removed from list by then)
      setTimeout(() => {
        setProcessingRequestIds((prev) => {
          const next = new Set(prev)
          next.delete(confirmationDialog.requestId)
          return next
        })
      }, 1000)
    }
  }, [onAction, confirmationDialog])

  const computeExpiryState = React.useCallback(
    (request: Request) => {
      if (request.status !== 'PENDING') {
        return { expired: false, timeLeftMs: null as number | null, progress: 0 }
      }

      const createdAtMs = new Date(request.createdAt).getTime()
      const totalWindow = 5 * 60 * 1000 // 5 دقیقه
      const expiresAtMs = createdAtMs + totalWindow
      const expired = now >= expiresAtMs
      const timeLeftMs = expiresAtMs - now
      const elapsedMs = Math.max(0, now - createdAtMs)
      const progress = Math.max(0, Math.min(1, elapsedMs / totalWindow))

      return { expired, timeLeftMs, progress }
    },
    [now]
  )

  const formatRemaining = (timeLeftMs: number | null) => {
    if (!timeLeftMs || timeLeftMs <= 0) return '۰ ثانیه'
    const totalSeconds = Math.max(Math.floor(timeLeftMs / 1000), 0)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    if (minutes > 0) {
      return `${minutes.toLocaleString('fa-IR')} دقیقه و ${seconds.toLocaleString(
        'fa-IR'
      )} ثانیه`
    }
    return `${seconds.toLocaleString('fa-IR')} ثانیه`
  }

  const content =
    requests.length === 0 ? (
      <Card className="p-8 text-center">
        <div className="mb-4 text-4xl">📋</div>
        <h3 className="mb-2 text-lg font-semibold">
          هیچ درخواستی در انتظار نیست
        </h3>
        <p className="text-muted-foreground">همه درخواست‌ها پردازش شده‌اند</p>
      </Card>
    ) : (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {requests.map((request) => {
          const typeInfo = getTypeInfo(request.type)
          const isPending = request.status === 'PENDING'
          const isProcessing = processingRequestIds.has(request.id)
          const { expired, timeLeftMs, progress } = computeExpiryState(request)
          // Don't show expired badge if request is being processed
          const showExpiredBadge = expired && isPending && !isProcessing

          return (
            <Card
              key={request.id}
              className={`p-4 ${typeInfo.color} transition-all hover:shadow-md`}
            >
              <div className="mb-3 flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{typeInfo.icon}</span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className={`font-semibold ${typeInfo.textColor}`}>
                        {typeInfo.label}
                      </h3>
                      {request.type === 'TRADE' &&
                        request.side === 'BUY' &&
                        request.settlementMode && (
                          <Badge
                            variant="outline"
                            className={`px-2 py-0.5 text-[10px] ${
                              request.settlementMode === 'CREDIT'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                            }`}
                          >
                            {request.settlementMode === 'CREDIT'
                              ? 'خرید اعتباری (افزایش بدهی)'
                              : 'خرید نقدی (کسر از موجودی نقدی)'}
                          </Badge>
                        )}
                      {request.note && (
                        <Badge
                          variant="outline"
                          className="bg-blue-100 text-xs text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                        >
                          📝 دارای توضیحات
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      #{request.id.slice(0, 8)}
                    </p>
                  </div>
                </div>
                {showExpiredBadge ? (
                  <Badge
                    variant="outline"
                    className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                  >
                    منقضی شده
                  </Badge>
                ) : (
                  getStatusBadge((request.unifiedStatus || request.status) as any)
                )}
              </div>

              <div className="mb-4 space-y-2">
                {request.type === 'TRADE' ? (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">مقدار:</span>
                    <span className="font-semibold">
                      {formatTradeQuantity(request.quantity)}
                    </span>
                  </div>
                ) : (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">مبلغ:</span>
                    <span className="font-semibold">
                      {formatAmount(request.amount, request.currency)}
                    </span>
                  </div>
                )}

                {request.type === 'TRADE' && request.product && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">
                      محصول:
                    </span>
                    <span className="font-medium">{request.product.name}</span>
                  </div>
                )}

                {request.type === 'TRADE' && request.side && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">نوع:</span>
                    <span className="font-medium">
                      {request.side === 'BUY' ? 'خرید' : 'فروش'}
                    </span>
                  </div>
                )}

                {request.type === 'TRADE' && request.price && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">مظنه:</span>
                    <span className="font-medium">
                      {request.price.toLocaleString('fa-IR')} تومان
                    </span>
                  </div>
                )}

                {request.type === 'TRADE' &&
                  request.price &&
                  request.amount && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">
                        مبلغ کل:
                      </span>
                      <span className="font-semibold text-green-600 dark:text-green-400">
                        {request.amount.toLocaleString('fa-IR')} تومان
                      </span>
                    </div>
                  )}

                {request.type === 'TRANSFER' &&
                  request.fromUser &&
                  request.toUser && (
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">
                          از:
                        </span>
                        <span className="text-sm font-medium">
                          {formatUser(request.fromUser)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">
                          به:
                        </span>
                        <span className="text-sm font-medium">
                          {formatUser(request.toUser)}
                        </span>
                      </div>
                    </div>
                  )}

                {request.user && request.type !== 'TRANSFER' && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">
                      کاربر:
                    </span>
                    <span className="text-sm font-medium">
                      {formatUser(request.user)}
                    </span>
                  </div>
                )}

                {request.reference && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">مرجع:</span>
                    <span className="font-mono text-xs">
                      {request.reference}
                    </span>
                  </div>
                )}

                {request.bankAccount && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">حساب:</span>
                    <span className="font-mono text-xs">
                      {request.bankAccount}
                    </span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">تاریخ:</span>
                  <span className="text-xs">
                    {formatDate(request.createdAt)}
                  </span>
                </div>

                {/* تایم‌لاین اعتبار ۵ دقیقه‌ای برای درخواست‌های در انتظار */}
                {isPending && mounted && !isProcessing && (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>زمان باقی‌مانده</span>
                      <span
                        className={
                          expired
                            ? 'font-semibold text-red-600 dark:text-red-400'
                            : ''
                        }
                      >
                        {expired
                          ? '۰ ثانیه (منقضی شده)'
                          : formatRemaining(timeLeftMs)}
                      </span>
                    </div>
                    <div className="h-[6px] w-full overflow-hidden rounded-full bg-muted/40">
                      <div
                        className={`h-full transition-all duration-700 ${
                          expired ? 'bg-red-500' : 'bg-yellow-500'
                        }`}
                        style={{
                          width: `${expired ? 100 : Math.floor(progress * 100)}%`
                        }}
                      />
                    </div>
                    {expired && (
                      <div className="text-center text-xs font-medium text-red-600 dark:text-red-400">
                        ⚠️ زمان درخواست به پایان رسیده است
                      </div>
                    )}
                  </div>
                )}

                {request.note && (
                  <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-900/20">
                    <div className="flex items-start gap-2">
                      <span className="text-sm text-blue-600 dark:text-blue-400">
                        💬
                      </span>
                      <div className="flex-1">
                        <p className="mb-1 text-xs font-semibold text-blue-800 dark:text-blue-300">
                          توضیحات مشتری:
                        </p>
                        <p className="whitespace-pre-wrap text-sm text-blue-900 dark:text-blue-200">
                          {request.note}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* عکس فیش واریز */}
                {request.type === 'DEPOSIT' && request.receiptUrl && (
                  <div className="mt-3 rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-800 dark:bg-green-900/20">
                    <div className="flex items-start gap-2">
                      <span className="text-sm text-green-600 dark:text-green-400">
                        📄
                      </span>
                      <div className="flex-1">
                        <p className="mb-2 text-xs font-semibold text-green-800 dark:text-green-300">
                          رسید واریز:
                        </p>
                        <div className="relative">
                          <img
                            src={request.receiptUrl}
                            alt="رسید واریز"
                            className="h-24 w-full cursor-pointer rounded border border-green-200 object-cover transition-opacity hover:opacity-90 dark:border-green-700"
                            onClick={() =>
                              window.open(request.receiptUrl, '_blank')
                            }
                          />
                          <div className="absolute right-1 top-1 rounded bg-black/50 px-1 py-0.5 text-[10px] text-xs text-white">
                            کلیک
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {isPending && showExpiredBadge && onDismiss && (
                <div className="mt-2 flex justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-900"
                    onClick={() => onDismiss(request.id)}
                  >
                    <span className="ml-1 text-base">✕</span>
                    بستن
                  </Button>
                </div>
              )}

              {isPending && !expired && !isProcessing && onAction && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="flex-1 bg-green-600 hover:bg-green-700"
                    onClick={() => handleActionClick(request, 'approve')}
                  >
                    تایید
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 border-red-300 text-red-600 hover:bg-red-50"
                    onClick={() => handleActionClick(request, 'reject')}
                  >
                    رد
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 border-blue-300 text-blue-600 hover:bg-blue-50 dark:border-blue-700 dark:hover:bg-blue-950"
                    onClick={() =>
                      setAccountStatusModal({
                        open: true,
                        requestId: request.id,
                        requestType: request.type
                      })
                    }
                  >
                    وضعیت حساب
                  </Button>
                </div>
              )}
              {isProcessing && (
                <div className="flex items-center justify-center gap-2 py-2 text-sm text-muted-foreground">
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></span>
                  در حال پردازش...
                </div>
              )}
            </Card>
          )
        })}
      </div>
    )

  return (
    <>
      {content}
      <ConfirmationDialog
        open={confirmationDialog.open}
        onOpenChange={(open) =>
          setConfirmationDialog((prev) => ({ ...prev, open }))
        }
        title={`${confirmationDialog.action === 'approve' ? 'تایید' : 'رد'} درخواست`}
        description={`آیا از ${confirmationDialog.action === 'approve' ? 'تایید' : 'رد'} درخواست ${getTypeInfo(confirmationDialog.type).label} به مبلغ ${confirmationDialog.amount} برای ${confirmationDialog.user} مطمئن هستید؟`}
        confirmText={
          confirmationDialog.action === 'approve'
            ? 'بله، تایید کن'
            : 'بله، رد کن'
        }
        cancelText="خیر، لغو کن"
        variant={
          confirmationDialog.action === 'reject' ? 'destructive' : 'default'
        }
        onConfirm={handleConfirmAction}
        loading={loading}
      />
      <CustomerAccountStatusModal
        open={accountStatusModal.open}
        onOpenChange={(open) =>
          setAccountStatusModal((prev) => ({ ...prev, open }))
        }
        requestId={accountStatusModal.requestId}
        requestType={accountStatusModal.requestType}
      />
    </>
  )
})
