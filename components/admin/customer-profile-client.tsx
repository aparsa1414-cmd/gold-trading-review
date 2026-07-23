'use client'

import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import Link from 'next/link'
import { useToast } from '@/hooks/use-toast'
import { formatDateJalali } from '@/lib/format'

interface AdminCustomerProfileClientProps {
  id: string
}

interface AdminCustomerResponse {
  ok: boolean
  user: any
  balances: any[]
  transactions: any[]
  notes: any[]
  cash: number
  debt: number
  debtMode?: 'FROZEN_SUM' | 'MARK_TO_MARKET'
}

export function AdminCustomerProfileClient({
  id
}: AdminCustomerProfileClientProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<AdminCustomerResponse | null>(null)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [frozen, setFrozen] = useState(false)
  const [password, setPassword] = useState('')

  const [debtClearing, setDebtClearing] = useState(false)

  const reload = async () => {
    try {
      const res = await fetch(`/api/admin/customers/${id}`, {
        cache: 'no-store'
      })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.ok) {
        throw new Error(j?.error || 'خطا در بارگذاری اطلاعات مشتری')
      }
      setData(j)
    } catch (e: any) {
      toast({
        title: 'خطا',
        description: e?.message || 'خطا در بروزرسانی اطلاعات مشتری',
        variant: 'destructive' as any
      })
    }
  }

  const handleClearDebt = async () => {
    if (!data?.user?.id) return
    try {
      setDebtClearing(true)
      setError(null)

      const res = await fetch(`/api/admin/customers/${data.user.id}/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settleDebtOnly: true,
          clearDebt: true,
          reason: 'admin_clear_debt'
        })
      })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.ok) {
        throw new Error(j?.message || j?.error || 'خطا در صفر کردن بدهی')
      }

      toast({
        title: 'انجام شد',
        description: 'بدهی نقدی مشتری صفر شد.'
      })

      await reload()
    } catch (e: any) {
      setError(e?.message || 'خطا در صفر کردن بدهی')
      toast({
        title: 'خطا',
        description: e?.message || 'خطا در صفر کردن بدهی',
        variant: 'destructive' as any
      })
    } finally {
      setDebtClearing(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`/api/admin/customers/${id}`, {
          cache: 'no-store'
        })
        const j = await res.json().catch(() => null)
        if (!res.ok || !j?.ok) {
          if (!cancelled) {
            setError(j?.error || 'خطا در بارگذاری اطلاعات مشتری')
            setLoading(false)
          }
          return
        }
        if (cancelled) return
        setData(j)
        setFirstName(j.user.firstName ?? '')
        setLastName(j.user.lastName ?? '')
        setPhone(j.user.phone ?? '')
        setIsActive(!!j.user.isActive)
        setFrozen(!!j.user.frozen)
      } catch {
        if (!cancelled) {
          setError('خطای شبکه در بارگذاری اطلاعات مشتری')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id])

  const handleSave = async () => {
    if (!data?.user?.id) return
    try {
      setSaving(true)
      setError(null)
      const body: any = {
        firstName: firstName || null,
        lastName: lastName || null,
        phone: phone || null,
        isActive,
        frozen
      }
      if (password && password.length >= 6) {
        body.password = password
      }

      const res = await fetch(`/api/admin/customers/${data.user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.ok) {
        throw new Error(j?.error || 'خطا در ذخیره‌سازی تغییرات')
      }

      toast({
        title: 'ذخیره شد',
        description: 'اطلاعات مشتری با موفقیت به‌روزرسانی شد.'
      })
      setPassword('')
    } catch (e: any) {
      setError(e?.message || 'خطا در ذخیره‌سازی تغییرات')
      toast({
        title: 'خطا',
        description: e?.message || 'خطا در ذخیره‌سازی تغییرات',
        variant: 'destructive' as any
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading && !data) {
    return (
      <main className="mx-auto max-w-4xl space-y-6">
        <Card className="p-8 text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <div className="font-semibold">در حال بارگذاری اطلاعات مشتری...</div>
        </Card>
      </main>
    )
  }

  if (error && !data) {
    return (
      <main className="mx-auto max-w-4xl space-y-6">
        <Card className="space-y-4 p-8 text-center">
          <div className="text-lg font-semibold text-red-600">
            خطا در بارگذاری مشتری
          </div>
          <div className="text-sm text-muted-foreground">{error}</div>
          <Button asChild variant="outline">
            <Link href="/admin/customers">بازگشت به لیست مشتریان</Link>
          </Button>
        </Card>
      </main>
    )
  }

  if (!data?.user) {
    return (
      <main className="mx-auto max-w-4xl space-y-6">
        <Card className="space-y-4 p-8 text-center">
          <div className="text-lg font-semibold">مشتری یافت نشد</div>
          <Button asChild variant="outline">
            <Link href="/admin/customers">بازگشت به لیست مشتریان</Link>
          </Button>
        </Card>
      </main>
    )
  }

  const { user, cash, debt, balances, transactions, notes, debtMode } = data

  const cashToman = Number(cash || 0)
  const debtToman = Number(debt || 0)

  const formatTxAmount = (t: any) => {
    const type = String(t?.type || '')
    const amount = Number(t?.amount || 0)
    const isRial = type === 'DEPOSIT' || type === 'WITHDRAWAL' || type === 'TRANSFER'
    const unit = isRial ? 'ریال' : 'تومان'
    return `${amount.toLocaleString('fa-IR')} ${unit}`
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="gradient-text heading-gold text-2xl font-bold">
            پروفایل مشتری
          </h1>
          <p className="text-sm text-muted-foreground">
            مشاهده و ویرایش اطلاعات مشتری، وضعیت حساب و سوابق
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/customers">بازگشت به لیست</Link>
        </Button>
      </div>

      {error && <div className="text-sm text-red-600">{error}</div>}

      <Card className="space-y-4 p-4 md:p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <div className="text-lg font-semibold">
              {`${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() ||
                'بدون نام'}
            </div>
            <div className="text-sm text-muted-foreground">
              موبایل: {user.phone || '—'}
            </div>
            <div className="text-xs text-muted-foreground">
              تاریخ ایجاد:{' '}
              {user.createdAt ? formatDateJalali(user.createdAt) : '—'}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant={user.isActive ? 'outline' : 'destructive'}>
              {user.isActive ? 'فعال' : 'غیرفعال'}
            </Badge>
            {user.frozen && <Badge variant="destructive">حساب مسدود شده</Badge>}
            <Badge variant="outline">KYC: {user.kycStatus ?? 'نامشخص'}</Badge>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleClearDebt}
              disabled={debtClearing}
            >
              {debtClearing ? 'در حال انجام...' : 'صفر کردن بدهی نقدی'}
            </Button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="flex flex-col gap-1 p-4">
            <span className="text-xs text-muted-foreground">
              موجودی نقدی (تقریبی)
            </span>
            <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
              {cashToman.toLocaleString('fa-IR')} تومان
            </span>
          </Card>
          <Card className="flex flex-col gap-1 p-4">
            <span className="text-xs text-muted-foreground">
              {debtMode === 'MARK_TO_MARKET'
                ? 'ارزش روز دارایی‌ها (بر اساس قیمت فروش)'
                : 'بدهی نقدی (تقریبی)'}
            </span>
            <span
              className={`text-lg font-bold ${debtToman > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}
            >
              {debtToman.toLocaleString('fa-IR')} تومان
            </span>
          </Card>
          <Card className="flex flex-col gap-1 p-4">
            <span className="text-xs text-muted-foreground">سقف اعتبار</span>
            <span className="text-lg font-bold">
              {typeof (user as any).creditLimit === 'number'
                ? `${Number((user as any).creditLimit).toLocaleString('fa-IR')} تومان`
                : '—'}
            </span>
          </Card>
        </div>
      </Card>

      <Tabs defaultValue="profile" className="space-y-4">
        <TabsList>
          <TabsTrigger value="profile">اطلاعات پایه</TabsTrigger>
          <TabsTrigger value="activity">تراکنش‌ها و سوابق</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-4">
          <Card className="space-y-4 p-4 md:p-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Label>نام</Label>
                <Input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>نام‌خانوادگی</Label>
                <Input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>موبایل</Label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>رمز عبور جدید (اختیاری)</Label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="حداقل ۶ کاراکتر"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>حساب فعال باشد</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={frozen}
                  onChange={(e) => setFrozen(e.target.checked)}
                />
                <span>حساب مسدود شود</span>
              </label>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" asChild>
                <Link href="/admin/customers">انصراف</Link>
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
              </Button>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="space-y-3 p-4 md:p-6">
              <h3 className="text-lg font-semibold">آخرین تراکنش‌ها</h3>
              {transactions.length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  تراکنشی یافت نشد.
                </div>
              ) : (
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {transactions.slice(0, 20).map((t: any) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between border-b pb-2 text-sm last:border-none last:pb-0"
                    >
                      <div>
                        <div className="font-medium">
                          {t.type || '—'}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatDateJalali(t.createdAt)}
                        </div>
                      </div>
                      <div className="text-left">
                        <div className="font-semibold">
                          {formatTxAmount(t)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {t.status}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-3 p-4 md:p-6">
              <h3 className="text-lg font-semibold">یادداشت‌ها</h3>
              {notes.length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  یادداشتی ثبت نشده است.
                </div>
              ) : (
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {notes.map((n: any) => (
                    <div
                      key={n.id}
                      className="space-y-1 rounded-md border p-2 text-sm"
                    >
                      <div>{n.content}</div>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{formatDateJalali(n.createdAt)}</span>
                        {n.createdBy && <span>توسط: {n.createdBy}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card className="space-y-3 p-4 md:p-6">
            <h3 className="text-lg font-semibold">ریز موجودی‌ها</h3>
            {balances.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                موجودی ثبت نشده است.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="p-2 text-right">دارایی</th>
                    <th className="p-2 text-right">مقدار</th>
                    <th className="p-2 text-right">به‌روزرسانی</th>
                  </tr>
                </thead>
                <tbody>
                  {balances.map((b: any) => (
                    <tr key={b.id} className="border-b last:border-none">
                      <td className="p-2">{b.assetType || 'دارایی'}</td>
                      <td className="p-2">
                        {Number(b.amount || 0).toLocaleString('fa-IR')}
                      </td>
                      <td className="p-2 text-xs text-muted-foreground">
                        {b.updatedAt ? formatDateJalali(b.updatedAt) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  )
}

// For Next.js compatibility with client components imported from server components,
// also export a default component (mirrors pattern used by other admin client pages).
export default AdminCustomerProfileClient
