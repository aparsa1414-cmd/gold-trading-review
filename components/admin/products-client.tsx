'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { SerializableProduct } from '@/lib/serializers'

interface ProductsClientProps {
  initialProducts: SerializableProduct[]
}

export function ProductsClient({ initialProducts }: ProductsClientProps) {
  const [items, setItems] = React.useState<any[]>(initialProducts)
  const [q, setQ] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [page, setPage] = React.useState(1)
  const pageSize = 20

  const toFaType = (t?: string) => {
    switch (t) {
      case 'COIN':
        return 'سکه'
      case 'MELTED':
        return 'آب‌شده'
      case 'GOLD18':
        return 'طلای ۱۸'
      case 'CUSTOM':
        return 'سفارشی'
      default:
        return '—'
    }
  }

  const typeBadgeClass = (t?: string) => {
    switch (t) {
      case 'COIN':
        return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
      case 'MELTED':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
      case 'GOLD18':
        return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
      case 'CUSTOM':
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
      default:
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
    }
  }

  const toFaUnit = (unit?: string) => {
    switch (unit) {
      case 'GRAM':
        return 'گرم'
      case 'PIECE':
        return 'عدد'
      case 'UNIT':
        return 'واحد'
      case 'MESGHAL':
        return 'مثقال'
      default:
        return 'گرم'
    }
  }

  const load = React.useCallback(async () => {
    setLoading(true)
    const r = await fetch('/api/admin/products?q=' + encodeURIComponent(q), {
      cache: 'no-store'
    })
    const j = await r.json().catch(() => ({ ok: false }))
    if (j.ok) setItems(j.items)
    setLoading(false)
  }, [q])

  React.useEffect(() => {
    const timer = setTimeout(() => {
      load()
    }, 300)
    return () => clearTimeout(timer)
  }, [q])

  const paged = React.useMemo(() => {
    const start = (page - 1) * pageSize
    return items.slice(start, start + pageSize)
  }, [items, page])

  return (
    <main className="space-y-8">
      <h1 className="gradient-text heading-gold text-3xl font-bold">
        مدیریت کالا
      </h1>
      <div className="flex items-center gap-2">
        <Input
          className="w-full max-w-md"
          placeholder="جستجو"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
        <Button asChild>
          <a href="/admin/products/new">ایجاد کالا</a>
        </Button>
      </div>
      {loading ? (
        <div className="py-10 text-center">در حال بارگذاری...</div>
      ) : (
        <Card className="overflow-hidden p-0 dark:border-slate-700 dark:bg-[#0e203f]">
          <table className="w-full text-sm">
            <thead className="bg-muted dark:bg-slate-800/60 dark:text-slate-200">
              <tr>
                <th className="p-2 text-right">نماد</th>
                <th className="p-2 text-right">نام</th>
                <th className="p-2 text-right">وضعیت</th>
                <th className="p-2 text-right">نوع</th>
                <th className="p-2 text-right">واحد</th>
                <th className="p-2 text-right">دسته</th>
                <th className="p-2 text-right">قیمت‌گذاری</th>
                <th className="p-2 text-right">اکشن</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((it) => (
                <tr
                  key={it.id}
                  className="border-t transition-colors hover:bg-muted/30 dark:border-slate-700 dark:hover:bg-slate-800/40"
                >
                  <td className="p-2 font-mono text-xs">{it.symbol}</td>
                  <td className="p-2">{it.name}</td>
                  <td className="p-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                        it.isActive
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                      }`}
                    >
                      {it.isActive ? 'فعال' : 'غیرفعال'}
                    </span>
                  </td>
                  <td className="p-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${typeBadgeClass(it.productType)}`}
                    >
                      {toFaType(it.productType)}
                    </span>
                  </td>
                  <td className="p-2">{toFaUnit(it.unit)}</td>
                  <td className="p-2">{it.category ?? '—'}</td>
                  <td className="p-2">
                    <a
                      className="text-xs text-amber-600 hover:underline dark:text-amber-400"
                      href={`/admin/pricing?productId=${it.id}`}
                    >
                      تنظیم قیمت
                    </a>
                  </td>
                  <td className="p-2">
                    <a
                      className="text-blue-600 hover:underline dark:text-blue-400"
                      href={`/admin/products/${it.id}`}
                    >
                      ویرایش
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between p-2 text-xs">
            <div>تعداد: {items.length}</div>
            <div className="flex items-center gap-2">
              <button
                className="rounded-md border px-2 py-1 disabled:opacity-50"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                قبلی
              </button>
              <div>
                صفحه {page} از{' '}
                {Math.max(1, Math.ceil(items.length / pageSize))}
              </div>
              <button
                className="rounded-md border px-2 py-1 disabled:opacity-50"
                disabled={page >= Math.ceil(items.length / pageSize)}
                onClick={() => setPage((p) => p + 1)}
              >
                بعدی
              </button>
            </div>
          </div>
        </Card>
      )}
    </main>
  )
}
