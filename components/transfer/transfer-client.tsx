'use client'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { useNotify } from '@/hooks/useNotify'
import {
  formatCurrencyToman,
  formatDateJalali,
  formatTransferStatusFa,
  rialToToman,
  tomanToRial
} from '@/lib/format'
import { apiFetch, apiPostJson } from '@/lib/api'

// ✅ FIXED: Use dynamic imports with ssr: false to prevent Server Component import errors
// This ensures components are only loaded on the client side, preventing "Cannot read properties of undefined (reading 'call')" errors
const PersianNumberInput = dynamic(
  () =>
    import('@/components/form/persian-number-input').then((m) => ({
      default: m.PersianNumberInput
    })),
  {
    ssr: false
  }
)
const OTPInput = dynamic(
  () =>
    import('@/components/form/otp-input').then((m) => ({
      default: m.OTPInput
    })),
  {
    ssr: false
  }
)
const Button = dynamic(
  () => import('@/components/ui/button').then((m) => ({ default: m.Button })),
  {
    ssr: false
  }
)
const DataTable = dynamic(
  () =>
    import('@/components/data/data-table').then((m) => ({
      default: m.DataTable
    })),
  {
    ssr: false
  }
)

export function TransferClient() {
  const { show } = useNotify()
  const [to, setTo] = React.useState('')
  const [toPhone, setToPhone] = React.useState('')
  const [weightGram, setWeightGram] = React.useState(0)
  const [desiredPrice, setDesiredPrice] = React.useState<number | ''>('')
  const [note, setNote] = React.useState('')
  const [pendingId, setPendingId] = React.useState<string | null>(null)
  const [rows, setRows] = React.useState<any[]>([])
  const [searchResults, setSearchResults] = React.useState<any[]>([])
  const [showSearchResults, setShowSearchResults] = React.useState(false)

  // ✅ FIXED: Memoize load function and ensure it only runs once on mount
  const load = React.useCallback(async () => {
    try {
      const j = await apiFetch<any>('/api/transfers')
      setRows(j.items || [])
    } catch (e: any) {
      console.error('Load transfers error:', e)
      show({
        title: 'خطا',
        description: 'خطا در بارگذاری سوابق',
        variant: 'error'
      })
    }
  }, [show])

  // ✅ FIXED: Use ref to ensure load only runs once on mount
  const hasLoadedRef = React.useRef(false)
  React.useEffect(() => {
    if (!hasLoadedRef.current) {
      hasLoadedRef.current = true
      load()
    }
  }, [load])

  const searchUser = async (query: string) => {
    if (!query || query.trim().length < 2) {
      setSearchResults([])
      setShowSearchResults(false)
      return
    }
    try {
      const res = await fetch(
        `/api/users/search?q=${encodeURIComponent(query)}`
      )
      const j = await res.json()
      const items = j.items || []
      setSearchResults(items)
      setShowSearchResults(items.length > 0)
    } catch (e) {
      console.error('Search user error:', e)
      setSearchResults([])
      setShowSearchResults(false)
    }
  }

  const start = async () => {
    try {
      if (!to || !to.trim()) {
        show({
          title: 'خطا',
          description: 'گیرنده را انتخاب کنید',
          variant: 'error'
        })
        return
      }
      if (!weightGram || weightGram <= 0) {
        show({
          title: 'خطا',
          description: 'وزن را وارد کنید',
          variant: 'error'
        })
        return
      }
      const amount =
        typeof desiredPrice === 'number' && desiredPrice > 0
          ? tomanToRial(desiredPrice * weightGram)
          : 0
      if (amount <= 0) {
        show({
          title: 'خطا',
          description: 'مبلغ نامعتبر است',
          variant: 'error'
        })
        return
      }
      const j = await apiPostJson<any>('/api/transfers', {
        toUserId: to,
        amount,
        note,
        toPhone,
        weightGram,
        desiredPrice:
          typeof desiredPrice === 'number' ? desiredPrice : undefined
      })
      if (j && j.ok) {
        setPendingId(j.id)
        show({ title: 'کد تایید ارسال شد', variant: 'success' })
      } else {
        show({
          title: 'خطا',
          description: j?.message || 'خطا در ثبت درخواست',
          variant: 'error'
        })
      }
    } catch (e: any) {
      show({
        title: 'خطا',
        description: e?.message || 'خطا در ثبت درخواست',
        variant: 'error'
      })
    }
  }

  const verify = async (code: string) => {
    if (!pendingId) return
    try {
      const j = await apiPostJson<any>(`/api/transfers/${pendingId}/verify`, {
        code
      })
      if (j && j.ok) {
        show({ title: 'انتقال انجام شد', variant: 'success' })
        setPendingId(null)
        setTo('')
        setToPhone('')
        setWeightGram(0)
        setDesiredPrice('')
        setNote('')
        await load()
      } else {
        show({
          title: 'خطا',
          description: j?.message || 'خطا در تایید حواله',
          variant: 'error'
        })
      }
    } catch (e: any) {
      show({
        title: 'خطا',
        description: e?.message || 'خطا در تایید حواله',
        variant: 'error'
      })
    }
  }

  return (
    <main className="space-y-6 sm:space-y-8">
      <h1 className="gradient-text heading-gold text-2xl font-bold sm:text-3xl">
        حواله داخلی
      </h1>
      {!pendingId ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            start()
          }}
          className="space-y-3 rounded-lg border p-4 dark:border-slate-700 dark:bg-[#0e203f]"
        >
          <div className="relative space-y-1">
            <label className="text-sm dark:text-slate-300">
              گیرنده (شناسه کاربر یا شماره موبایل)
            </label>
            <input
              className="h-9 w-full rounded-md border px-3 py-1 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              value={to}
              onChange={(e) => {
                setTo(e.target.value)
                searchUser(e.target.value)
              }}
              placeholder="ID کاربر یا شماره موبایل"
            />
            {showSearchResults && searchResults.length > 0 && (
              <div className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-md border bg-white shadow-lg dark:bg-slate-800">
                {searchResults.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    className="w-full px-3 py-2 text-right text-sm hover:bg-gray-100 dark:hover:bg-slate-700"
                    onClick={() => {
                      setTo(user.id)
                      setToPhone(user.phone || '')
                      setShowSearchResults(false)
                      setSearchResults([])
                    }}
                  >
                    {user.firstName} {user.lastName} - {user.phone}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-1">
            <label className="text-sm dark:text-slate-300">
              شماره همراه طرف حساب (اختیاری)
            </label>
            <input
              className="h-9 w-full rounded-md border px-3 py-1 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              value={toPhone}
              onChange={(e) => setToPhone(e.target.value)}
              placeholder="09xxxxxxxxx"
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm dark:text-slate-300">وزن (گرم)</label>
              <PersianNumberInput
                allowDecimals
                maxFractionDigits={3}
                value={weightGram}
                onValueChange={(n) => setWeightGram(n)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm dark:text-slate-300">
                قیمت دلخواه (تومان)
              </label>
              <PersianNumberInput
                allowDecimals={false}
                value={typeof desiredPrice === 'number' ? desiredPrice : 0}
                onValueChange={(n) => setDesiredPrice(n || '')}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-sm dark:text-slate-300">توضیحات</label>
            <textarea
              className="w-full rounded-md border p-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="توضیحات اختیاری..."
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm dark:text-slate-300">
              مبلغ کل (تومان)
            </label>
            <div className="flex h-9 w-full items-center rounded-md border bg-gray-50 px-3 py-1 text-sm text-gray-900 dark:bg-slate-800 dark:text-white">
              {formatCurrencyToman(
                Number(
                  (typeof desiredPrice === 'number' ? desiredPrice : 0) *
                    (weightGram || 0)
                )
              )}
            </div>
          </div>
          <Button type="submit" className="w-full">
            ارسال کد تایید
          </Button>
        </form>
      ) : (
        <div className="space-y-3 rounded-lg border p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="text-sm dark:text-slate-300">
            کد تایید انتقال را وارد کنید
          </div>
          <OTPInput onComplete={verify} />
          <Button
            variant="outline"
            onClick={() => {
              setPendingId(null)
            }}
            className="mt-2 w-full"
          >
            انصراف
          </Button>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="heading-gold text-lg font-semibold">سوابق حواله</h2>
        <DataTable
          columns={[
            {
              key: 'createdAt',
              header: 'تاریخ',
              render: (r: any) => formatDateJalali(r.createdAt)
            },
            {
              key: 'amount',
              header: 'مبلغ',
              render: (r: any) =>
                formatCurrencyToman(rialToToman(Number(r.amount)))
            },
            {
              key: 'fromUser',
              header: 'فرستنده',
              className: 'hidden sm:table-cell',
              render: (r: any) => {
                const user = r.fromUser || {}
                return (
                  `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
                  user.phone ||
                  '—'
                )
              }
            },
            {
              key: 'toUser',
              header: 'گیرنده',
              className: 'hidden sm:table-cell',
              render: (r: any) => {
                const user = r.toUser || {}
                return (
                  `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
                  user.phone ||
                  '—'
                )
              }
            },
            {
              key: 'status',
              header: 'وضعیت',
              render: (r: any) => formatTransferStatusFa(r.status)
            }
          ]}
          data={rows}
        />
      </section>
    </main>
  )
}
