'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { formatDateJalali } from '@/lib/format'
import { useToast } from '@/hooks/use-toast'

interface Activity {
  id: string
  action: string
  entity: string | null
  entityId: string | null
  createdAt: string
  user: {
    id: string
    name: string
    phone: string | null
  } | null
  details: any
  meta: any
}

export default function AdminActivityPage() {
  const { toast } = useToast()
  const [activities, setActivities] = React.useState<Activity[]>([])
  const [loading, setLoading] = React.useState(true)
  const [page, setPage] = React.useState(1)
  const [totalPages, setTotalPages] = React.useState(1)
  const [total, setTotal] = React.useState(0)
  const [actionTypes, setActionTypes] = React.useState<string[]>([])

  // Filters
  const [actionFilter, setActionFilter] = React.useState<string>('')
  const [entityFilter, setEntityFilter] = React.useState<string>('')
  const [searchQuery, setSearchQuery] = React.useState<string>('')
  const [startDate, setStartDate] = React.useState<string>('')
  const [endDate, setEndDate] = React.useState<string>('')

  const loadActivities = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('page', page.toString())
      params.set('limit', '50')

      if (actionFilter) params.set('action', actionFilter)
      if (entityFilter) params.set('entity', entityFilter)
      if (searchQuery) params.set('search', searchQuery)
      if (startDate) params.set('startDate', startDate)
      if (endDate) params.set('endDate', endDate)

      const response = await fetch(`/api/admin/activity?${params.toString()}`, {
        cache: 'no-store'
      })
      const data = await response.json()

      if (data.ok) {
        setActivities(data.activities)
        setTotalPages(data.pagination.pages)
        setTotal(data.pagination.total)
        if (data.actionTypes) {
          setActionTypes(data.actionTypes)
        }
      } else {
        toast({
          title: 'خطا',
          description: data.message || 'خطا در بارگذاری فعالیت‌ها',
          variant: 'destructive'
        })
      }
    } catch (error) {
      console.error('Error loading activities:', error)
      toast({
        title: 'خطا',
        description: 'خطا در ارتباط با سرور',
        variant: 'destructive'
      })
    } finally {
      setLoading(false)
    }
  }, [page, actionFilter, entityFilter, searchQuery, startDate, endDate, toast])

  React.useEffect(() => {
    loadActivities()
  }, [loadActivities])

  const handleExport = async () => {
    try {
      const params = new URLSearchParams()
      if (actionFilter) params.set('action', actionFilter)
      if (entityFilter) params.set('entity', entityFilter)
      if (searchQuery) params.set('search', searchQuery)
      if (startDate) params.set('startDate', startDate)
      if (endDate) params.set('endDate', endDate)
      params.set('limit', '10000') // Export all

      const response = await fetch(`/api/admin/activity?${params.toString()}`)
      const data = await response.json()

      if (data.ok) {
        // Create CSV
        const csv = [
          [
            'ID',
            'Action',
            'Entity',
            'Entity ID',
            'User',
            'Phone',
            'Date',
            'IP',
            'User Agent'
          ].join(','),
          ...data.activities.map((a: Activity) =>
            [
              a.id,
              a.action,
              a.entity || '',
              a.entityId || '',
              a.user?.name || '',
              a.user?.phone || '',
              new Date(a.createdAt).toLocaleString('fa-IR'),
              (a.details?.ip || '').replace(/,/g, ';'),
              (a.details?.userAgent || '').replace(/,/g, ';')
            ].join(',')
          )
        ].join('\n')

        const blob = new Blob(['\ufeff' + csv], {
          type: 'text/csv;charset=utf-8;'
        })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `activities-${new Date().toISOString().split('T')[0]}.csv`
        a.click()
        URL.revokeObjectURL(url)

        toast({
          title: 'موفق',
          description: 'فایل CSV با موفقیت دانلود شد'
        })
      }
    } catch (error) {
      toast({
        title: 'خطا',
        description: 'خطا در export',
        variant: 'destructive'
      })
    }
  }

  const getActionBadge = (action: string) => {
    if (action.includes('LOGIN')) {
      return (
        <Badge
          variant="outline"
          className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
        >
          ورود
        </Badge>
      )
    }
    if (action.includes('APPROVE')) {
      return (
        <Badge
          variant="outline"
          className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
        >
          تایید
        </Badge>
      )
    }
    if (action.includes('REJECT')) {
      return (
        <Badge
          variant="outline"
          className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
        >
          رد
        </Badge>
      )
    }
    if (action.includes('CREATE')) {
      return (
        <Badge
          variant="outline"
          className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
        >
          ایجاد
        </Badge>
      )
    }
    if (action.includes('UPDATE')) {
      return (
        <Badge
          variant="outline"
          className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"
        >
          به‌روزرسانی
        </Badge>
      )
    }
    if (action.includes('DELETE')) {
      return (
        <Badge
          variant="outline"
          className="bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400"
        >
          حذف
        </Badge>
      )
    }
    return <Badge variant="outline">{action}</Badge>
  }

  return (
    <main className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="gradient-text heading-gold text-3xl font-bold">
          فعالیت‌های سیستم (Activity Log)
        </h1>
        <div className="flex items-center gap-2">
          <Button onClick={handleExport} variant="outline" size="sm">
            Export CSV
          </Button>
          <Button onClick={loadActivities} variant="outline" size="sm">
            بروزرسانی
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-sm font-medium">جستجو</label>
            <Input
              placeholder="جستجو در action, entity, ID..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">نوع فعالیت</label>
            <Select
              value={actionFilter || 'all'}
              onValueChange={(v) => {
                setActionFilter(v === 'all' ? '' : v)
                setPage(1)
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="همه" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه</SelectItem>
                {actionTypes.map((action) => (
                  <SelectItem key={action} value={action}>
                    {action}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Entity</label>
            <Input
              placeholder="TRADE, DEPOSIT, etc."
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">از تاریخ</label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">تا تاریخ</label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value)
                setPage(1)
              }}
            />
          </div>
        </div>
      </Card>

      {/* Activities List */}
      <Card className="overflow-hidden p-0">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-b-2 border-amber-500"></div>
              <p className="text-muted-foreground">در حال بارگذاری...</p>
            </div>
          </div>
        ) : activities.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-muted-foreground">فعالیتی یافت نشد</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted dark:bg-slate-800/60">
                  <tr>
                    <th className="p-3 text-right">تاریخ/زمان</th>
                    <th className="p-3 text-right">نوع فعالیت</th>
                    <th className="p-3 text-right">Entity</th>
                    <th className="p-3 text-right">کاربر</th>
                    <th className="p-3 text-right">IP</th>
                    <th className="p-3 text-right">جزئیات</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.map((activity) => (
                    <tr
                      key={activity.id}
                      className="border-t transition-colors hover:bg-muted/30"
                    >
                      <td className="p-3">
                        <div className="text-xs">
                          {formatDateJalali(activity.createdAt)}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {new Date(activity.createdAt).toLocaleTimeString(
                            'fa-IR'
                          )}
                        </div>
                      </td>
                      <td className="p-3">{getActionBadge(activity.action)}</td>
                      <td className="p-3">
                        {activity.entity && (
                          <div>
                            <div className="font-medium">{activity.entity}</div>
                            {activity.entityId && (
                              <div className="font-mono text-xs text-muted-foreground">
                                {activity.entityId.slice(0, 8)}...
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        {activity.user ? (
                          <div>
                            <div className="font-medium">
                              {activity.user.name}
                            </div>
                            {activity.user.phone && (
                              <div className="text-xs text-muted-foreground">
                                {activity.user.phone}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">سیستم</span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="font-mono text-xs">
                          {activity.details?.ip || '—'}
                        </div>
                      </td>
                      <td className="p-3">
                        <details className="cursor-pointer">
                          <summary className="text-xs text-primary hover:underline">
                            مشاهده
                          </summary>
                          <pre className="mt-2 max-w-xs overflow-auto rounded bg-muted p-2 text-[10px]">
                            {JSON.stringify(activity.details || {}, null, 2)}
                          </pre>
                        </details>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Pagination */}
            <div className="flex items-center justify-between border-t p-4">
              <div className="text-sm text-muted-foreground">
                نمایش {(page - 1) * 50 + 1} تا {Math.min(page * 50, total)} از{' '}
                {total} فعالیت
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  قبلی
                </Button>
                <div className="text-sm">
                  صفحه {page} از {totalPages}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  بعدی
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </main>
  )
}
