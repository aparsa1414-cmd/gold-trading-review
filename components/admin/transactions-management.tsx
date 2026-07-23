'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import {
  Calendar,
  Download,
  Filter,
  Search,
  User,
  DollarSign,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react'
import { formatPersianDate } from '@/lib/date-utils'
import { useDebounce } from '@/lib/utils/debounce'
import { TableSkeleton } from '@/components/ui/loading-skeletons'

interface Transaction {
  id: string
  type:
    | 'DEPOSIT'
    | 'WITHDRAWAL'
    | 'TRADE'
    | 'TRANSFER'
    | 'REFUND'
    | 'ADJUSTMENT'
  amount: number
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
  isExpired?: boolean // For PENDING trades that have expired
  description?: string
  reference?: string
  createdAt: string
  updatedAt: string
  user: {
    id: string
    phone: string
    name: string
    email?: string
  }
  meta?: any
  links?: any
}

interface TransactionsManagementProps {
  initialTransactions?: Transaction[]
  initialSummary?: any
}

export function TransactionsManagement({
  initialTransactions = [],
  initialSummary
}: TransactionsManagementProps) {
  const [transactions, setTransactions] =
    React.useState<Transaction[]>(initialTransactions)
  const [summary, setSummary] = React.useState(initialSummary)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // Filters
  const [filters, setFilters] = React.useState({
    type: '',
    status: '',
    search: '',
    startDate: '',
    endDate: ''
  })

  // Pagination
  const [pagination, setPagination] = React.useState({
    page: 1,
    limit: 50,
    total: 0,
    pages: 0
  })

  const loadTransactions = React.useCallback(
    async (page = 1, newFilters = filters) => {
      setLoading(true)
      try {
        const params = new URLSearchParams({
          page: page.toString(),
          limit: pagination.limit.toString(),
          ...Object.fromEntries(
            Object.entries(newFilters).filter(([_, v]) => v)
          )
        })

        const response = await fetch(`/api/admin/transactions?${params}`)
        const data = await response.json()

        if (data.ok) {
          setTransactions(data.transactions)
          setSummary(data.summary)
          setPagination(data.pagination)
          setError(null)
        } else {
          setError(data.error || 'خطا در بارگذاری تراکنش‌ها')
        }
      } catch (e) {
        setError('خطای شبکه')
      } finally {
        setLoading(false)
      }
    },
    [filters, pagination.limit]
  )

  React.useEffect(() => {
    if (initialTransactions.length === 0) {
      loadTransactions()
    }
  }, [loadTransactions, initialTransactions.length])

  // ✅ FIXED: Debounce search input
  const debouncedSearch = useDebounce(filters.search, 500)

  React.useEffect(() => {
    if (debouncedSearch !== filters.search) {
      // Search is debounced, but we update the filter immediately for UI responsiveness
      return
    }
    // Only trigger load when debounced value matches current filter
    if (filters.search === debouncedSearch) {
      const newFilters = { ...filters, search: debouncedSearch }
      loadTransactions(1, newFilters)
    }
  }, [debouncedSearch])

  const handleFilterChange = (key: string, value: string) => {
    const newFilters = { ...filters, [key]: value === 'all' ? '' : value }
    setFilters(newFilters)
    // ✅ FIXED: Don't debounce non-search filters
    if (key !== 'search') {
      loadTransactions(1, newFilters)
    }
  }

  const handleExport = async () => {
    try {
      const params = new URLSearchParams({
        ...Object.fromEntries(Object.entries(filters).filter(([_, v]) => v))
      })

      const response = await fetch(`/api/admin/transactions/export?${params}`)

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `transactions_${new Date().toISOString().split('T')[0]}.xlsx`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        setError('خطا در خروجی فایل')
      }
    } catch (e) {
      setError('خطای شبکه در خروجی')
    }
  }

  const getStatusBadge = (status: string, isExpired?: boolean) => {
    // If trade is PENDING but expired, show as expired
    const effectiveStatus = status === 'PENDING' && isExpired ? 'EXPIRED' : status
    
    const variants = {
      PENDING: {
        variant: 'secondary' as const,
        icon: Clock,
        text: 'در انتظار'
      },
      EXPIRED: {
        variant: 'destructive' as const,
        icon: AlertCircle,
        text: 'منقضی شده'
      },
      COMPLETED: {
        variant: 'default' as const,
        icon: CheckCircle,
        text: 'تکمیل شده'
      },
      EXECUTED: {
        variant: 'default' as const,
        icon: CheckCircle,
        text: 'اجرا شده'
      },
      APPROVED: {
        variant: 'default' as const,
        icon: CheckCircle,
        text: 'تایید شده'
      },
      FAILED: {
        variant: 'destructive' as const,
        icon: XCircle,
        text: 'ناموفق'
      },
      REJECTED: {
        variant: 'destructive' as const,
        icon: XCircle,
        text: 'رد شده'
      },
      CANCELLED: {
        variant: 'outline' as const,
        icon: AlertCircle,
        text: 'لغو شده'
      }
    }

    const config = variants[effectiveStatus as keyof typeof variants] || variants.PENDING
    const Icon = config.icon

    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {config.text}
      </Badge>
    )
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'DEPOSIT':
        return <DollarSign className="h-4 w-4 text-green-600" />
      case 'WITHDRAWAL':
        return <DollarSign className="h-4 w-4 text-red-600" />
      case 'TRADE':
        return <span className="text-amber-600">⚖️</span>
      case 'TRANSFER':
        return <DollarSign className="h-4 w-4 text-purple-600" />
      default:
        return <DollarSign className="h-4 w-4 text-gray-600" />
    }
  }

  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat('fa-IR').format(amount)
  }

  const formatDate = (dateString: string) => {
    return formatPersianDate(dateString)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">گزارش تراکنش‌ها</h2>
          <p className="text-muted-foreground">
            مشاهده تاریخچه‌ی تراکنش‌های مالی (فقط خواندنی)
          </p>
        </div>
        <Button
          variant="outline"
          className="flex items-center gap-2"
          onClick={handleExport}
        >
          <Download className="h-4 w-4" />
          خروجی Excel
        </Button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm text-muted-foreground">مجموع واریزها</p>
                <p className="text-2xl font-bold">
                  {formatAmount(summary?.totalDeposits || 0)} تومان
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-red-600" />
              <div>
                <p className="text-sm text-muted-foreground">مجموع برداشت‌ها</p>
                <p className="text-2xl font-bold">
                  {formatAmount(summary?.totalWithdrawals || 0)} تومان
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm text-muted-foreground">مجموع معاملات</p>
                <p className="text-2xl font-bold">
                  {formatAmount(summary?.totalTrades || 0)} تومان
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-orange-600" />
              <div>
                <p className="text-sm text-muted-foreground">در انتظار</p>
                <p className="text-2xl font-bold">
                  {summary?.pendingCount || 0} تراکنش
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
          <div className="relative">
            <Search className="absolute right-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="جستجو..."
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              className="pr-10"
            />
          </div>

          <Select
            value={filters.type}
            onValueChange={(value) => handleFilterChange('type', value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="نوع تراکنش" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه انواع</SelectItem>
              <SelectItem value="DEPOSIT">واریز</SelectItem>
              <SelectItem value="WITHDRAWAL">برداشت</SelectItem>
              <SelectItem value="TRADE">معامله</SelectItem>
              <SelectItem value="TRANSFER">انتقال</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.status}
            onValueChange={(value) => handleFilterChange('status', value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="وضعیت" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه وضعیت‌ها</SelectItem>
              <SelectItem value="PENDING">در انتظار</SelectItem>
              <SelectItem value="COMPLETED">تکمیل شده</SelectItem>
              <SelectItem value="FAILED">ناموفق</SelectItem>
              <SelectItem value="CANCELLED">لغو شده</SelectItem>
            </SelectContent>
          </Select>

          <Input
            type="date"
            placeholder="از تاریخ"
            value={filters.startDate}
            onChange={(e) => handleFilterChange('startDate', e.target.value)}
          />

          <Input
            type="date"
            placeholder="تا تاریخ"
            value={filters.endDate}
            onChange={(e) => handleFilterChange('endDate', e.target.value)}
          />

          <Button
            variant="outline"
            onClick={() => {
              const emptyFilters = {
                type: 'all',
                status: 'all',
                search: '',
                startDate: '',
                endDate: ''
              }
              setFilters(emptyFilters)
              loadTransactions(1, {
                type: '',
                status: '',
                search: '',
                startDate: '',
                endDate: ''
              })
            }}
          >
            پاک کردن فیلترها
          </Button>
        </div>
      </Card>

      {/* Transactions Table */}
      <Card>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>شناسه</TableHead>
                <TableHead>نوع</TableHead>
                <TableHead>مشتری</TableHead>
                <TableHead>مبلغ</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead>تاریخ</TableHead>
                <TableHead>جزئیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell className="font-mono text-sm">
                    {transaction.id.slice(-8)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getTypeIcon(transaction.type)}
                      <span>
                        {transaction.type === 'TRADE'
                          ? `معامله ${transaction.meta?.side === 'BUY' ? 'خرید' : 'فروش'}`
                          : transaction.type === 'DEPOSIT'
                            ? 'واریز'
                            : transaction.type === 'WITHDRAWAL'
                              ? 'برداشت'
                              : transaction.type === 'TRANSFER'
                                ? 'حواله'
                                : transaction.type}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium">{transaction.user.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {transaction.user.phone}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <span
                        className={
                          transaction.amount >= 0
                            ? 'text-green-600'
                            : 'text-red-600'
                        }
                      >
                        {formatAmount(Math.abs(transaction.amount))} تومان
                      </span>
                      {transaction.type === 'TRADE' && transaction.meta && (
                        <div className="text-xs text-muted-foreground">
                          {transaction.meta.quantity} گرم ×{' '}
                          {formatAmount(transaction.meta.price)} تومان
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{getStatusBadge(transaction.status, transaction.isExpired)}</TableCell>
                  <TableCell>
                    <div>
                      <p className="text-sm">
                        {formatDate(transaction.createdAt)}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button size="sm" variant="ghost">
                          جزئیات
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl">
                        <DialogHeader>
                          <DialogTitle>جزئیات تراکنش</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="text-sm font-medium">
                                شناسه تراکنش
                              </label>
                              <p className="text-sm text-muted-foreground">
                                {transaction.id}
                              </p>
                            </div>
                            <div>
                              <label className="text-sm font-medium">نوع</label>
                              <p className="text-sm">
                                {transaction.type === 'TRADE'
                                  ? `معامله ${transaction.meta?.side === 'BUY' ? 'خرید' : 'فروش'}`
                                  : transaction.type === 'DEPOSIT'
                                    ? 'واریز'
                                    : transaction.type === 'WITHDRAWAL'
                                      ? 'برداشت'
                                      : transaction.type === 'TRANSFER'
                                        ? 'حواله'
                                        : transaction.type}
                              </p>
                            </div>
                            <div>
                              <label className="text-sm font-medium">
                                مبلغ
                              </label>
                              <p className="text-sm">
                                {formatAmount(transaction.amount)} تومان
                              </p>
                            </div>
                            <div>
                              <label className="text-sm font-medium">
                                وضعیت
                              </label>
                              <div>{getStatusBadge(transaction.status, transaction.isExpired)}</div>
                            </div>
                            <div>
                              <label className="text-sm font-medium">
                                مشتری
                              </label>
                              <p className="text-sm">{transaction.user.name}</p>
                              <p className="text-sm text-muted-foreground">
                                {transaction.user.phone}
                              </p>
                            </div>
                            <div>
                              <label className="text-sm font-medium">
                                تاریخ ایجاد
                              </label>
                              <p className="text-sm">
                                {formatDate(transaction.createdAt)}
                              </p>
                            </div>
                          </div>
                          {transaction.description && (
                            <div>
                              <label className="text-sm font-medium">
                                توضیحات
                              </label>
                              <p className="text-sm">
                                {transaction.description}
                              </p>
                            </div>
                          )}
                          {transaction.reference && (
                            <div>
                              <label className="text-sm font-medium">
                                مرجع
                              </label>
                              <p className="text-sm">{transaction.reference}</p>
                            </div>
                          )}
                        </div>
                      </DialogContent>
                    </Dialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="flex items-center justify-between p-4">
            <p className="text-sm text-muted-foreground">
              نمایش {(pagination.page - 1) * pagination.limit + 1} تا{' '}
              {Math.min(pagination.page * pagination.limit, pagination.total)}{' '}
              از {pagination.total} تراکنش
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page === 1}
                onClick={() => loadTransactions(pagination.page - 1)}
              >
                قبلی
              </Button>
              <span className="text-sm">
                صفحه {pagination.page} از {pagination.pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page === pagination.pages}
                onClick={() => loadTransactions(pagination.page + 1)}
              >
                بعدی
              </Button>
            </div>
          </div>
        )}
      </Card>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-red-800">{error}</p>
        </div>
      )}
    </div>
  )
}
