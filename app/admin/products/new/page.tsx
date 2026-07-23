'use client'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export default function AdminProductNewPage() {
  const [form, setForm] = React.useState<any>({
    symbol: '',
    name: '',
    price: 0,
    isActive: true,
    productType: 'CUSTOM',
    unit: 'GRAM'
  })
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const router = useRouter()

  const create = async () => {
    setError(null)
    if (form.symbol.trim().length < 2) {
      setError('نماد باید حداقل ۲ کاراکتر باشد')
      return
    }
    if (form.name.trim().length < 2) {
      setError('نام باید حداقل ۲ کاراکتر باشد')
      return
    }
    if (form.price < 0) {
      setError('قیمت نمی‌تواند منفی باشد')
      return
    }
    setSaving(true)
    const r = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form)
    })
    const j = await r.json().catch(() => ({ ok: false }))
    setSaving(false)
    if (!j.ok) {
      setError(j.details ? `خطا: ${JSON.stringify(j.details)}` : 'ایجاد ناموفق')
      return
    }

    const createdId = j?.item?.id
    if (createdId) {
      router.push(`/admin/pricing?productId=${createdId}&openCreate=1`)
      return
    }

    router.push('/admin/products')
  }

  return (
    <main className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">ایجاد کالا</h1>
      {error && (
        <div className="text-sm text-red-600 dark:text-red-400">{error}</div>
      )}
      <Card className="p-6">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <label className="text-sm text-foreground">نماد</label>
            <Input
              value={form.symbol}
              onChange={(e) => setForm({ ...form, symbol: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm text-foreground">نام</label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm text-foreground">قیمت (تومان)</label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.price}
              onChange={(e) =>
                setForm({ ...form, price: parseFloat(e.target.value) || 0 })
              }
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm text-foreground">نوع</label>
            <select
              className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              value={form.productType}
              onChange={(e) => setForm({ ...form, productType: e.target.value })}
            >
              <option value="COIN">سکه</option>
              <option value="MELTED">آبشده</option>
              <option value="GOLD18">طلای ۱۸</option>
              <option value="CUSTOM">سفارشی</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-sm text-foreground">واحد</label>
            <select
              className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
            >
              <option value="GRAM">گرم</option>
              <option value="PIECE">عدد</option>
              <option value="UNIT">واحد</option>
              <option value="MESGHAL">مثقال</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-sm text-foreground">وضعیت</label>
            <select
              className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              value={form.isActive ? '1' : '0'}
              onChange={(e) =>
                setForm({ ...form, isActive: e.target.value === '1' })
              }
            >
              <option value="1">فعال</option>
              <option value="0">غیرفعال</option>
            </select>
          </div>
          <div className="space-y-1 md:col-span-2">
            <label className="text-sm text-foreground">توضیحات</label>
            <textarea
              className="w-full rounded-md border border-input bg-background p-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              rows={4}
              value={form.description ?? ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <Button onClick={create} disabled={saving}>
            {saving ? 'در حال ایجاد...' : 'ایجاد'}
          </Button>
          <Button variant="outline" asChild>
            <a href="/admin/products">انصراف</a>
          </Button>
        </div>
      </Card>
    </main>
  )
}
