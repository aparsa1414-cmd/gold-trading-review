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
  quantity?: number // For trades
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
    firstName?: string
    lastName?: string
    phone?: string
  }
  toUser?: {
    id: string
    firstName?: string
    lastName?: string
    phone?: string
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
  receiptUrl?: string
  meta?: any
  settlementMode?: 'CASH' | 'CREDIT'
}

interface RecentRequestsProps {
  requests: Request[]
  onViewAll?: () => void
  onAction?: (
    requestId: string,
    action: 'approve' | 'reject',
    type: string
  ) => void
  onDismiss?: (requestId: string) => void
  variant?: 'compact' | 'full'
}

export const RecentRequests = React.memo(function RecentRequests({
  requests,
  onViewAll,
  onAction,
  onDismiss,
  variant = 'full'
}: RecentRequestsProps) {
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
  const timerRef = React.useRef<number | null>(null)
  const [processingRequestIds, setProcessingRequestIds] = React.useState<
    Set<string>
  >(new Set())

  // Only start timer after mount to avoid hydration mismatch
  React.useEffect(() => {
    setMounted(true)
  }, [])

  // Timer for updating timeline
  React.useEffect(() => {
    // Clean up any existing timer first
    if (timerRef.current) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }

    const pendingRequests = requests.filter((r) => r.status === 'PENDING')
    if (pendingRequests.length > 0) {
      const updateNow = () => setNow(Date.now())
      updateNow()
      timerRef.current = window.setInterval(updateNow, 5000)
      return () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current)
          timerRef.current = null
        }
      }
    }
  }, [requests])

  // Compute expiry state for pending requests
  const computeExpiryState = React.useCallback(
    (request: Request) => {
      if (request.status !== 'PENDING') {
        return { expired: false, timeLeftMs: null, progress: 0 }
      }

      const createdAtMs = new Date(request.createdAt).getTime()
      const totalWindow = 5 * 60 * 1000 // 5 minutes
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
      return `${minutes.toLocaleString('fa-IR')} دقیقه و ${seconds.toLocaleString('fa-IR')} ثانیه`
    }
    return `${seconds.toLocaleString('fa-IR')} ثانیه`
  }
  const getTypeInfo = (type: string) => {
    switch (type) {
      case 'DEPOSIT':
        return {
          label: 'واریز',
          icon: '💰',
          color: 'text-green-600 dark:text-green-400'
        }
      case 'WITHDRAWAL':
        return {
          label: 'برداشت',
          icon: '💸',
          color: 'text-red-600 dark:text-red-400'
        }
      case 'TRANSFER':
        return {
          label: 'حواله',
          icon: '🔄',
          color: 'text-blue-600 dark:text-blue-400'
        }
      case 'TRADE':
        return {
          label: 'معامله',
          icon: '⚖️',
          color: 'text-amber-600 dark:text-amber-400'
        }
      default:
        return {
          label: 'نامشخص',
          icon: '❓',
          color: 'text-gray-600 dark:text-gray-400'
        }
    }
  }

  const isCompact = variant === 'compact'

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return (
          <Badge
            variant="outline"
            className="bg-yellow-100 text-xs text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
          >
            در انتظار
          </Badge>
        )
      case 'APPROVED':
        return (
          <Badge
            variant="outline"
            className="bg-green-100 text-xs text-green-800 dark:bg-green-900/30 dark:text-green-400"
          >
            تایید شده
          </Badge>
        )
      case 'CONFIRMED':
        return (
          <Badge
            variant="outline"
            className="bg-green-100 text-xs text-green-800 dark:bg-green-900/30 dark:text-green-400"
          >
            تایید شده
          </Badge>
        )
      case 'EXECUTED':
        return (
          <Badge
            variant="outline"
            className="bg-green-100 text-xs text-green-800 dark:bg-green-900/30 dark:text-green-400"
          >
            انجام شده
          </Badge>
        )
      case 'COMPLETED':
        return (
          <Badge
            variant="outline"
            className="bg-green-100 text-xs text-green-800 dark:bg-green-900/30 dark:text-green-400"
          >
            تکمیل شده
          </Badge>
        )
      case 'PAID':
        return (
          <Badge
            variant="outline"
            className="bg-green-100 text-xs text-green-800 dark:bg-green-900/30 dark:text-green-400"
          >
            پرداخت شده
          </Badge>
        )
      case 'REJECTED':
        return (
          <Badge
            variant="outline"
            className="bg-red-100 text-xs text-red-800 dark:bg-red-900/30 dark:text-red-400"
          >
            رد شده
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="text-xs">
            {status}
          </Badge>
        )
    }
  }

  const formatAmount = React.useCallback((amount: number, currency: string) => {
    return `${amount.toLocaleString('fa-IR')} ${currency === 'IRR' ? 'تومان' : 'دلار'}`
  }, [])

  const formatTradeQuantity = React.useCallback((quantity?: number) => {
    const qty = typeof quantity === 'number' ? quantity : 0
    return `${qty.toLocaleString('fa-IR')} گرم`
  }, [])

  const formatUser = (user: any) => {
    if (!user) return 'نامشخص'
    const name = [user.firstName, user.lastName].filter(Boolean).join(' ')
    return name || user.phone || 'کاربر'
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const handleActionClick = (
    request: Request,
    action: 'approve' | 'reject'
  ) => {
    const typeInfo = getTypeInfo(request.type)
    const user =
      request.type === 'TRANSFER' && request.fromUser && request.toUser
        ? `${formatUser(request.fromUser)} → ${formatUser(request.toUser)}`
        : request.user
          ? formatUser(request.user)
          : 'نامشخص'

    let amountText = formatAmount(request.amount, request.currency)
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
  }

  const handleConfirmAction = async () => {
    if (!onAction) return

    setLoading(true)
    setProcessingRequestIds((prev) => new Set([...prev, confirmationDialog.requestId]))
    try {
      await onAction(
        confirmationDialog.requestId,
        confirmationDialog.action,
        confirmationDialog.type
      )
      // Close dialog after successful action
      setConfirmationDialog((prev) => ({ ...prev, open: false }))
    } catch (error) {
      console.error('Error in handleConfirmAction:', error)
      // Keep dialog open on error so user can retry
    } finally {
      setLoading(false)
      setTimeout(() => {
        setProcessingRequestIds((prev) => {
          const next = new Set(prev)
          next.delete(confirmationDialog.requestId)
          return next
        })
      }, 1000)
    }
  }

  if (requests.length === 0) {
    return (
      <Card className="p-4">
        <div className="py-6 text-center">
          <div className="mb-2 text-3xl">📋</div>
          <h3 className="mb-1 font-semibold">هیچ درخواستی در انتظار نیست</h3>
          <p className="text-sm text-muted-foreground">
            همه درخواست‌ها پردازش شده‌اند
          </p>
        </div>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {requests.slice(0, 12).map((request) => {
          const typeInfo = getTypeInfo(request.type)
          const isPending = request.status === 'PENDING'
          const isProcessing = processingRequestIds.has(request.id)

          return (
            <div
              key={request.id}
              className="bg-card rounded-xl border-2 p-4 transition-all hover:border-primary/30 hover:shadow-lg"
            >
              {/* Header با آیکون و Badge */}
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={`rounded-lg p-2 ${
                      request.type === 'DEPOSIT'
                        ? 'bg-emerald-100 dark:bg-emerald-900/30'
                        : request.type === 'WITHDRAWAL'
                          ? 'bg-red-100 dark:bg-red-900/30'
                          : request.type === 'TRADE'
                            ? 'bg-amber-100 dark:bg-amber-900/30'
                            : 'bg-blue-100 dark:bg-blue-900/30'
                    }`}
                  >
                    <span className="text-2xl">{typeInfo.icon}</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className={`text-sm font-bold ${typeInfo.color}`}>
                        {typeInfo.label}
                      </div>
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
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDate(request.createdAt)}
                    </div>
                  </div>
                </div>
                {getStatusBadge((request.unifiedStatus || request.status) as any)}
              </div>

              {/* اطلاعات کاربر */}
              <div className="mb-3 rounded-lg bg-muted/50 p-2">
                <div className="mb-1 text-xs text-muted-foreground">کاربر:</div>
                <div className="text-sm font-medium">
                  {request.type === 'TRANSFER' && request.fromUser && request.toUser ? (
                    <div className="flex flex-col gap-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">از:</span>
                        <span>{formatUser(request.fromUser)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">به:</span>
                        <span>{formatUser(request.toUser)}</span>
                      </div>
                    </div>
                  ) : request.user ? (
                    <div className="flex flex-col">
                      <span>{formatUser(request.user)}</span>
                      {request.user.phone && (
                        <span className="text-xs text-muted-foreground">
                          {request.user.phone}
                        </span>
                      )}
                    </div>
                  ) : (
                    'نامشخص'
                  )}
                </div>
              </div>

              {/* محصول (برای Trade) - در حالت فشرده فقط یک خط ساده نشان بده */}
              {request.type === 'TRADE' && request.product && (
                <div className="mb-2 rounded-lg border border-amber-200 bg-amber-50 p-2 dark:border-amber-800 dark:bg-amber-950/20">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="mb-0.5 truncate text-xs text-amber-700 dark:text-amber-400">
                        {request.product.name}
                      </div>
                      {!isCompact && (
                        <div className="truncate text-[11px] text-muted-foreground">
                          {request.product.symbol}
                        </div>
                      )}
                    </div>
                    <div
                      className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                        request.side === 'BUY'
                          ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                          : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      }`}
                    >
                      {request.side === 'BUY' ? 'خرید' : 'فروش'}
                    </div>
                  </div>
                </div>
              )}

              {/* مبلغ و جزئیات */}
              <div className="mb-2 rounded-lg border border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10 p-3">
                {request.type === 'TRADE' ? (
                  <>
                    <div className="mb-1 text-xs text-muted-foreground">مقدار:</div>
                    <div className="text-lg font-bold">
                      {formatTradeQuantity(request.quantity)}
                    </div>

                    {!isCompact && typeof request.price === 'number' && (
                      <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <span>مظنه:</span>
                        <span className="font-semibold">
                          {request.price.toLocaleString('fa-IR')}
                        </span>
                        <span>تومان</span>
                      </div>
                    )}

                    <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <span>مبلغ کل:</span>
                      <span className="font-bold text-green-600 dark:text-green-400">
                        {request.amount.toLocaleString('fa-IR')}
                      </span>
                      <span>تومان</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mb-1 text-xs text-muted-foreground">مبلغ:</div>
                    <div className="text-lg font-bold">
                      {formatAmount(request.amount, request.currency)}
                    </div>
                  </>
                )}
                {request.reference && (
                  <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <span>شماره پیگیری:</span>
                    <span className="font-mono">{request.reference}</span>
                  </div>
                )}
              </div>

              {/* عکس فیش واریز - فقط در حالت کامل نمایش بده */}
              {!isCompact &&
                request.type === 'DEPOSIT' &&
                request.receiptUrl && (
                  <div className="mb-3 rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950/20">
                    <div className="mb-2 text-xs text-blue-700 dark:text-blue-400">
                      رسید واریز:
                    </div>
                    <div className="relative">
                      <img
                        src={request.receiptUrl}
                        alt="رسید واریز"
                        className="h-32 w-full cursor-pointer rounded-lg border border-blue-200 object-cover transition-opacity hover:opacity-90 dark:border-blue-700"
                        onClick={() =>
                          window.open(request.receiptUrl, '_blank')
                        }
                      />
                      <div className="absolute right-2 top-2 rounded bg-black/50 px-2 py-1 text-xs text-white">
                        کلیک برای بزرگنمایی
                      </div>
                    </div>
                  </div>
                )}

              {/* Timeline for pending requests - only render after mount to avoid hydration mismatch */}
              {isPending &&
                mounted &&
                (() => {
                  const { expired, timeLeftMs, progress } =
                    computeExpiryState(request)
                  return (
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
                  )
                })()}
              {/* Placeholder for SSR to avoid layout shift */}
              {isPending && !mounted && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>زمان باقی‌مانده</span>
                    <span>در حال محاسبه...</span>
                  </div>
                  <div className="h-[6px] w-full overflow-hidden rounded-full bg-muted/40">
                    <div
                      className="h-full bg-yellow-500"
                      style={{ width: '0%' }}
                    />
                  </div>
                </div>
              )}

              {/* دکمه‌های اقدام */}
              {isPending &&
                onAction &&
                (() => {
                  const { expired } = computeExpiryState(request)
                  return (
                    <div
                      className={`mt-3 flex gap-2 ${isCompact ? 'justify-end' : ''}`}
                    >
                      {expired ? (
                        // دکمه بستن برای درخواست‌های منقضی شده
                        onDismiss ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className={`${isCompact ? 'h-8 px-2 text-[11px]' : 'h-9 flex-1 text-sm'} border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-900`}
                            onClick={() => onDismiss(request.id)}
                          >
                            <span className="mr-1 text-base">✕</span>
                            {isCompact ? 'بستن' : 'بستن'}
                          </Button>
                        ) : null
                      ) : (
                        // دکمه‌های تایید و رد برای درخواست‌های فعال
                        <>
                          <Button
                            size="sm"
                            className={`${isCompact ? 'h-8 px-2 text-[11px]' : 'h-9 flex-1 text-sm'} bg-emerald-600 text-white shadow-sm hover:bg-emerald-700`}
                            onClick={() =>
                              handleActionClick(request, 'approve')
                            }
                            disabled={loading || isProcessing}
                          >
                            <span className="mr-1 text-base">✓</span>
                            {isCompact ? 'تایید' : 'تایید درخواست'}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className={`${isCompact ? 'h-8 px-2 text-[11px]' : 'h-9 flex-1 text-sm'} border-red-300 text-red-600 hover:bg-red-50 dark:border-red-700 dark:hover:bg-red-950`}
                            onClick={() => handleActionClick(request, 'reject')}
                            disabled={loading || isProcessing}
                          >
                            <span className="mr-1 text-base">✗</span>
                            {isCompact ? 'رد' : 'رد درخواست'}
                          </Button>
                          {!isCompact && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-9 flex-1 border-blue-300 text-blue-600 hover:bg-blue-50 dark:border-blue-700 dark:hover:bg-blue-950"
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
                          )}
                        </>
                      )}
                    </div>
                  )
                })()}
            </div>
          )
        })}
      </div>

      {requests.length > 12 && onViewAll && (
        <div className="pt-4 text-center">
          <Button
            variant="outline"
            size="sm"
            onClick={onViewAll}
            className="h-9 px-6"
          >
            مشاهده {requests.length - 12} درخواست دیگر ←
          </Button>
        </div>
      )}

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
    </div>
  )
})
