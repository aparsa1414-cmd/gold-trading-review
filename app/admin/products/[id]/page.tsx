'use client'
import * as React from 'react'
import { useRouter } from 'next/navigation'

export default function AdminProductEditPage({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const [item, setItem] = React.useState<any | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const router = useRouter()

  const resolvedParams = React.use(params)

  const load = async () => {
    const r = await fetch('/api/admin/products/' + resolvedParams.id, {
      cache: 'no-store'
    })
    const j = await r.json().catch(() => ({ ok: false }))
    if (!j.ok) setError('خطا در بارگذاری')
    else setItem(j.item)
  }
  React.useEffect(() => {
    load()
  }, [resolvedParams.id])

  const save = async () => {
    setSaving(true)
    const body = {
      name: item.name,
      symbol: item.symbol,
      price: item.price,
      description: item.description,
      isActive: item.isActive,
      category: item.category,
      productType: item.productType,
      unit: item.unit
    }
    const r = await fetch('/api/admin/products/' + resolvedParams.id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    const j = await r.json().catch(() => ({ ok: false }))
    setSaving(false)
    if (!j.ok) {
      setError('ذخیره ناموفق')
      return
    }
    router.push('/admin/products')
  }

  const handleDelete = async () => {
    if (!confirm('آیا از حذف این کالا مطمئن هستید؟')) return
    const r = await fetch('/api/admin/products/' + resolvedParams.id, {
      method: 'DELETE'
    })
    const j = await r.json().catch(() => ({ ok: false }))
    if (r.status === 409) {
      setError(j.error)
      return
    }
    if (j.ok) {
      router.push('/admin/products')
      return
    }
    setError(j.error || 'حذف ناموفق')
  }

  if (error)
    return (
      <main className="py-10 text-center text-red-600 dark:text-red-400">
        {error}
      </main>
    )
  if (!item)
    return (
      <main className="py-10 text-center text-foreground">
        در حال بارگذاری...
      </main>
    )

  return (
    <main className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">ویرایش کالا</h1>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <label className="text-sm text-foreground">نماد</label>
          <input
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            value={item.symbol}
            onChange={(e) => setItem({ ...item, symbol: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm text-foreground">نام</label>
          <input
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            value={item.name}
            onChange={(e) => setItem({ ...item, name: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm text-foreground">قیمت (تومان)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            value={item.price}
            onChange={(e) =>
              setItem({ ...item, price: parseFloat(e.target.value) || 0 })
            }
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm text-foreground">نوع</label>
          <select
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            value={item.productType || 'CUSTOM'}
            onChange={(e) => setItem({ ...item, productType: e.target.value })}
          >
            <option value="COIN">سکه</option>
            <option value="MELTED">آبشده</option>
            <option value="GOLD18">طلای ۱۸</option>
            <option value="CUSTOM">سفارشی</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm text-foreground">دسته‌بندی</label>
          <input
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            value={item.category ?? ''}
            onChange={(e) => setItem({ ...item, category: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm text-foreground">حداقل سفارش</label>
          <input
            type="number"
            min="0"
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            value={item.minOrderQty ?? 0}
            onChange={(e) =>
              setItem({ ...item, minOrderQty: parseFloat(e.target.value) || 0 })
            }
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm text-foreground">وضعیت</label>
          <select
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            value={item.isActive ? '1' : '0'}
            onChange={(e) =>
              setItem({ ...item, isActive: e.target.value === '1' })
            }
          >
            <option value="1">فعال</option>
            <option value="0">غیرفعال</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm text-foreground">واحد</label>
          <select
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            value={item.unit || 'GRAM'}
            onChange={(e) => setItem({ ...item, unit: e.target.value })}
          >
            <option value="GRAM">گرم</option>
            <option value="PIECE">عدد</option>
            <option value="UNIT">واحد</option>
            <option value="MESGHAL">مثقال</option>
          </select>
        </div>
        <div className="space-y-1 md:col-span-2">
          <label className="text-sm text-foreground">توضیحات</label>
          <textarea
            className="w-full rounded-md border border-input bg-background p-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            rows={4}
            value={item.description ?? ''}
            onChange={(e) => setItem({ ...item, description: e.target.value })}
          />
        </div>
      </div>
      <div className="flex gap-2">
        <a
          className="rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          href={`/admin/pricing?productId=${resolvedParams.id}`}
        >
          مشاهده/ویرایش قیمت‌گذاری
        </a>
        <button
          className="rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring/20 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          onClick={save}
          disabled={saving}
        >
          {saving ? 'در حال ذخیره...' : 'ذخیره'}
        </button>
        <button
          className="rounded-md border px-3 py-2 text-sm text-red-600 border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-800 dark:hover:bg-red-900/20"
          onClick={handleDelete}
          disabled={saving}
        >
          حذف
        </button>
        <a
          className="rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          href="/admin/products"
        >
          انصراف
        </a>
      </div>
    </main>
  )
}
