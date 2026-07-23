'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDateJalali } from '@/lib/format'

interface Request {
  id: string
  type: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER'
  status: string // Raw status from database
  unifiedStatus?: string // Normalized status (PENDING | APPROVED | REJECTED | EXECUTED | COMPLETED | PAID | CONFIRMED)
  createdAt: string
  note?: string

  // Trade specific fields
  productName?: string
  productSymbol?: string
  side?: 'BUY' | 'SELL'
  quantity?: number
  price?: number

  // Transaction specific fields
  amount?: number
  bank?: string
  trackingNumber?: string
  recipientPhone?: string
}

interface CustomerRequestsProps {
  requests: Request[]
  loading?: boolean
}

const statusConfig = {
  PENDING: {
    label: 'در انتظار',
    variant: 'secondary' as const,
    color: 'text-yellow-600 dark:text-yellow-400'
  },
  APPROVED: {
    label: 'تایید شده',
    variant: 'default' as const,
    color: 'text-green-600 dark:text-green-400'
  },
  REJECTED: {
    label: 'رد شده',
    variant: 'destructive' as const,
    color: 'text-red-600 dark:text-red-400'
  },
  EXECUTED: {
    label: 'انجام شده',
    variant: 'outline' as const,
    color: 'text-blue-600 dark:text-blue-400'
  },
  COMPLETED: {
    label: 'تکمیل شده',
    variant: 'default' as const,
    color: 'text-green-600 dark:text-green-400'
  },
  CONFIRMED: {
    label: 'تایید شده',
    variant: 'default' as const,
    color: 'text-green-600 dark:text-green-400'
  },
  PAID: {
    label: 'پرداخت شده',
    variant: 'default' as const,
    color: 'text-green-600 dark:text-green-400'
  }
}

const RequestCard = React.memo(({ request }: { request: Request }) => {
  // ✅ FIXED: Use unifiedStatus for consistent status mapping (matches admin panel)
  const displayStatus = request.unifiedStatus || request.status
  const config =
    statusConfig[displayStatus as keyof typeof statusConfig] ||
    statusConfig.PENDING

  const getRequestTitle = () => {
    switch (request.type) {
      case 'TRADE':
        return `${request.side === 'BUY' ? 'خرید' : 'فروش'} ${request.productName}`
      case 'DEPOSIT':
        return 'واریز وجه'
      case 'WITHDRAWAL':
        return 'برداشت وجه'
      case 'TRANSFER':
        return 'حواله وجه'
      default:
        return 'درخواست'
    }
  }

  const getRequestIcon = () => {
    switch (request.type) {
      case 'TRADE':
        return request.side === 'BUY' ? 'bg-green-500' : 'bg-red-500'
      case 'DEPOSIT':
        return 'bg-blue-500'
      case 'WITHDRAWAL':
        return 'bg-orange-500'
      case 'TRANSFER':
        return 'bg-purple-500'
      default:
        return 'bg-gray-500'
    }
  }

  const getRequestDetails = () => {
    const details = []

    if (request.type === 'TRADE') {
      details.push(
        <div key="quantity">
          <span className="text-muted-foreground">مقدار:</span>
          <span className="mr-1 font-medium">{request.quantity} گرم</span>
        </div>
      )
      details.push(
        <div key="price">
          <span className="text-muted-foreground">قیمت:</span>
          <span className="mr-1 font-medium">
            {request.price
              ? `${request.price.toLocaleString('fa-IR')} تومان`
              : 'سیستم'}
          </span>
        </div>
      )
    } else if (request.amount) {
      details.push(
        <div key="amount">
          <span className="text-muted-foreground">مبلغ:</span>
          <span className="mr-1 font-semibold text-green-600 dark:text-green-400">
            {request.amount.toLocaleString('fa-IR')} تومان
          </span>
        </div>
      )
    }

    if (request.bank) {
      details.push(
        <div key="bank">
          <span className="text-muted-foreground">بانک:</span>
          <span className="mr-1 font-medium">{request.bank}</span>
        </div>
      )
    }

    if (request.trackingNumber) {
      details.push(
        <div key="tracking">
          <span className="text-muted-foreground">شماره پیگیری:</span>
          <span className="mr-1 font-medium">{request.trackingNumber}</span>
        </div>
      )
    }

    if (request.recipientPhone) {
      details.push(
        <div key="recipient">
          <span className="text-muted-foreground">شماره گیرنده:</span>
          <span className="mr-1 font-medium">{request.recipientPhone}</span>
        </div>
      )
    }

    details.push(
      <div key="date">
        <span className="text-muted-foreground">تاریخ:</span>
        <span className="mr-1 font-medium">
          {formatDateJalali(new Date(request.createdAt))}
        </span>
      </div>
    )

    return details
  }

  return (
    <Card className="border-l-4 border-l-blue-500 p-4 transition-all duration-200 hover:shadow-md dark:border-slate-700 dark:bg-[#0e203f] dark:hover:bg-[#1a2e5a]">
      <div className="mb-3 flex items-start justify-between">
        <div className="flex items-center gap-2">
          <div className={`h-3 w-3 rounded-full ${getRequestIcon()}`}></div>
          <span className="text-sm font-medium">{getRequestTitle()}</span>
        </div>
        <Badge variant={config.variant} className="text-xs">
          {config.label}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        {getRequestDetails()}
      </div>

      {request.note && (
        <div className="mt-3 rounded bg-gray-50 p-2 text-sm dark:bg-slate-800">
          <span className="text-muted-foreground">یادداشت:</span>
          <span className="mr-1">{request.note}</span>
        </div>
      )}
    </Card>
  )
})

RequestCard.displayName = 'RequestCard'

export function CustomerRequests({
  requests,
  loading = false
}: CustomerRequestsProps) {
  if (loading) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">درخواست‌های من</h2>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse">
              <div className="h-24 rounded-lg bg-gray-200 dark:bg-slate-700"></div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (requests.length === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">درخواست‌های من</h2>
        <Card className="p-8 text-center dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="mb-2 text-muted-foreground">
            هنوز درخواستی ثبت نکرده‌اید
          </div>
          <Button asChild variant="outline" size="sm">
            <a href="/trade">ثبت درخواست جدید</a>
          </Button>
        </Card>
      </div>
    )
  }

  // ✅ FIXED: Group requests by unifiedStatus for consistent display (matches admin panel logic)
  const groupedRequests = requests.reduce(
    (acc, request) => {
      // Use unifiedStatus if available, fallback to status
      const displayStatus = request.unifiedStatus || request.status
      if (!acc[displayStatus]) {
        acc[displayStatus] = []
      }
      acc[displayStatus].push(request)
      return acc
    },
    {} as Record<string, Request[]>
  )

  // ✅ FIXED: Updated status order to match unified status values from normalizeStatus
  const statusOrder = [
    'PENDING',
    'APPROVED',
    'EXECUTED',
    'COMPLETED',
    'CONFIRMED',
    'PAID',
    'REJECTED'
  ]

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">درخواست‌های من</h2>

      {statusOrder.map((status) => {
        const statusRequests = groupedRequests[status]
        if (!statusRequests || statusRequests.length === 0) return null

        const config =
          statusConfig[status as keyof typeof statusConfig] ||
          statusConfig.PENDING

        return (
          <div key={status} className="space-y-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium">{config.label}</h3>
              <Badge variant="outline" className="text-xs">
                {statusRequests.length}
              </Badge>
            </div>
            <div className="space-y-3">
              {statusRequests.map((request) => (
                <RequestCard key={request.id} request={request} />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
