'use client'
import * as React from 'react'
import { DataTable } from '@/components/data/data-table'
import {
  formatCurrencyToman,
  rialToToman,
  formatDateJalali,
  formatWithdrawalStatusFa
} from '@/lib/format'
import { apiFetch } from '@/lib/api'
import { useNotify } from '@/hooks/useNotify'

interface WithdrawListProps {
  initialWithdrawals: any[]
}

export function WithdrawList({ initialWithdrawals }: WithdrawListProps) {
  const { show } = useNotify()
  // ✅ FIXED: Use initialWithdrawals directly, only fetch on events (not on mount)
  const [rows, setRows] = React.useState(initialWithdrawals)

  const load = React.useCallback(async () => {
    try {
      const j = await apiFetch<any>('/api/withdrawals')
      setRows(j.items || [])
    } catch (e: any) {
      console.error('Load withdrawals error:', e)
      show({
        title: 'خطا',
        description: 'خطا در بارگذاری سوابق',
        variant: 'error'
      })
    }
  }, [show])

  // ✅ FIXED: Only listen for events, don't fetch on mount (use initialWithdrawals from server)
  React.useEffect(() => {
    const handleWithdrawalSubmitted = () => {
      load()
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('withdrawal-submitted', handleWithdrawalSubmitted)
      return () => {
        window.removeEventListener(
          'withdrawal-submitted',
          handleWithdrawalSubmitted
        )
      }
    }
  }, [load])

  return (
    <section className="space-y-3">
      <h2 className="heading-gold text-lg font-semibold">سوابق برداشت</h2>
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
            key: 'status',
            header: 'وضعیت',
            render: (r: any) => formatWithdrawalStatusFa(r.status)
          },
          {
            key: 'accountInfo',
            header: 'اطلاعات حساب',
            className: 'hidden sm:table-cell',
            render: (r: any) => {
              const meta = r.meta || r.accountInfo || {}
              return meta.iban || meta.card || '—'
            }
          }
        ]}
        data={rows}
      />
    </section>
  )
}
