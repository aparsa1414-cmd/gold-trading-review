'use client'
import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { formatDateJalali } from '@/lib/format'

interface PaginationInfo {
  page: number
  limit: number
  total: number
  totalPages: number
}

interface CustomersClientProps {
  initialCustomers: any[]
  initialPagination?: PaginationInfo
}

export function CustomersClient({
  initialCustomers,
  initialPagination
}: CustomersClientProps) {
  const [rows, setRows] = React.useState<any[]>(initialCustomers)
  const [q, setQ] = React.useState('')
  const [kyc, setKyc] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [firstName, setFirstName] = React.useState('')
  const [lastName, setLastName] = React.useState('')
  const [phone, setPhone] = React.useState('')
  const [creating, setCreating] = React.useState(false)
  const [page, setPage] = React.useState(initialPagination?.page ?? 1)
  const [total, setTotal] = React.useState(initialPagination?.total ?? initialCustomers.length)
  const [totalPages, setTotalPages] = React.useState(
    initialPagination?.totalPages ?? 1
  )
  const pageSize = initialPagination?.limit ?? 20

  const load = React.useCallback(async () => {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (kyc) params.set('kyc', kyc)
    params.set('page', String(page))
    params.set('limit', String(pageSize))
    try {
      const res = await fetch('/api/admin/customers?' + params.toString(), {
        cache: 'no-store'
      })
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setError('عدم دسترسی')
        } else {
          setError('خطا در بارگذاری')
        }
        setRows([])
        return
      }
      let j: any = null
      try {
        j = await res.json()
      } catch {
        j = null
      }
      if (j?.ok) {
        setRows(j.items || [])
        setTotal(j.pagination?.total ?? j.items?.length ?? 0)
        setTotalPages(j.pagination?.totalPages ?? 1)
        setError(null)
      } else {
        setRows([])
        setError('خطا در دریافت داده')
      }
    } catch {
      setError('خطای شبکه')
      setRows([])
    }
  }, [q, kyc, page, pageSize])

  React.useEffect(() => {
    load()
  }, [load])

  const formatCash = (amount: number) => {
    const formatted = new Intl.NumberFormat('fa-IR', {
      maximumFractionDigits: 0
    }).format(Math.abs(amount))
    if (amount < 0) return `${formatted}-`
    return formatted
  }

  const exportCsv = () => {
    const header = 'id,firstName,lastName,email,phone,kycStatus,cash,createdAt\n'
    const body = rows
      .map(
        (r) =>
          `${r.id},${r.firstName ?? ''},${r.lastName ?? ''},${r.email ?? ''},${r.phone ?? ''},${r.kycStatus},${r.cash ?? 0},${r.createdAt}`
      )
      .join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'customers.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <main className="space-y-8">
      <h1 className="gradient-text heading-gold text-3xl font-bold">مشتریان</h1>
      {error && <div className="text-sm text-red-600">{error}</div>}
      <Card className="space-y-3 p-4">
        <h2 className="text-lg font-semibold">ایجاد مشتری جدید</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Input
            placeholder="نام"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
          <Input
            placeholder="نام‌خانوادگی"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
          <Input
            placeholder="موبایل"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className="text-sm text-gray-600">
          رمز عبور به طور خودکار تولید شده و از طریق پیامک ارسال خواهد شد
        </div>
        <div>
          <Button
            onClick={async () => {
              try {
                setCreating(true)
                const payload = {
                  firstName,
                  lastName,
                  phone,
                  sendWelcome: true
                }
                const res = await fetch('/api/admin/customers', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(payload)
                })
                const j = await res.json().catch(() => null)
                if (!res.ok || !j?.ok) {
                  if (j?.error === 'phone_exists') {
                    throw new Error(
                      j?.message ?? 'این شماره موبایل قبلاً ثبت شده است.'
                    )
                  }
                  throw new Error('خطا در ایجاد مشتری')
                }
                setFirstName('')
                setLastName('')
                setPhone('')
                await load()
                if (j.welcomeSmsQueued === false) {
                  setError(
                    j.welcomeSmsError
                      ? `مشتری ایجاد شد، اما ارسال پیامک خوش‌آمد ناموفق بود: ${j.welcomeSmsError}`
                      : 'مشتری ایجاد شد، اما ارسال پیامک خوش‌آمد انجام نشد. رمز عبور در پاسخ API برگردانده نمی‌شود.'
                  )
                } else {
                  setError(null)
                }
              } catch (e: any) {
                setError(e?.message ?? 'خطا در ایجاد')
              } finally {
                setCreating(false)
              }
            }}
            disabled={creating}
          >
            ایجاد مشتری
          </Button>
        </div>
      </Card>
      <div className="grid gap-3 md:grid-cols-4">
        <Input
          placeholder="جستجو (نام/موبایل)"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
        <Select
          value={kyc || 'ALL'}
          onValueChange={(v) => {
            setKyc(v === 'ALL' ? '' : v)
            setPage(1)
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="همه وضعیت‌ها" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">همه وضعیت‌ها</SelectItem>
            <SelectItem value="UNVERIFIED">تاییدنشده</SelectItem>
            <SelectItem value="PENDING">در انتظار</SelectItem>
            <SelectItem value="VERIFIED">تایید شده</SelectItem>
            <SelectItem value="REJECTED">رد شده</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={load}>اعمال فیلتر سرور</Button>
        <Button variant="outline" onClick={exportCsv}>
          خروجی CSV
        </Button>
      </div>

      <Card className="overflow-hidden p-0 dark:border-slate-700 dark:bg-[#0e203f]">
        <table className="w-full text-sm">
          <thead className="bg-muted dark:bg-slate-800/60 dark:text-slate-200">
            <tr>
              <th className="p-2 text-right">نام</th>
              <th className="p-2 text-right">موبایل</th>
              <th className="p-2 text-right">موجودی (تومان)</th>
              <th className="p-2 text-right">KYC</th>
              <th className="p-2 text-right">ایجاد</th>
              <th className="p-2 text-right">جزئیات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className="border-t transition-colors hover:bg-muted/30 dark:border-slate-700 dark:hover:bg-slate-800/40"
              >
                <td className="p-2">
                  {`${r.firstName ?? ''} ${r.lastName ?? ''}`.trim() || '—'}
                </td>
                <td className="p-2">{r.phone ?? '—'}</td>
                <td
                  className={`p-2 font-medium ${(r.cash ?? 0) < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}
                >
                  {typeof r.cash === 'number' ? formatCash(r.cash) : '—'}
                </td>
                <td className="p-2">{r.kycStatus}</td>
                <td className="p-2">{formatDateJalali(r.createdAt)}</td>
                <td className="p-2">
                  <a
                    className="text-blue-600 hover:underline dark:text-blue-400"
                    href={`/admin/customers/${r.id}`}
                  >
                    مشاهده
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex items-center justify-between p-2 text-xs">
          <div>تعداد: {total}</div>
          <div className="flex items-center gap-2">
            <button
              className="rounded-md border px-2 py-1 disabled:opacity-50"
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              قبلی
            </button>
            <div>
              صفحه {page} از {totalPages}
            </div>
            <button
              className="rounded-md border px-2 py-1 disabled:opacity-50"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              بعدی
            </button>
          </div>
        </div>
      </Card>
    </main>
  )
}
