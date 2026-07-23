'use client'
import { useState, useRef, useCallback, useEffect } from 'react'
import { DataTable } from '@/components/data/data-table'
import {
  formatCurrencyToman,
  rialToToman,
  formatDateJalali,
  formatDepositStatusFa
} from '@/lib/format'
import { apiFetch } from '@/lib/api'
import { useNotify } from '@/hooks/useNotify'

interface DepositListProps {
  initialDeposits: any[]
}

export function DepositList({ initialDeposits }: DepositListProps) {
  const { show } = useNotify()
  // ✅ FIXED: Use initialDeposits directly, only fetch on events (not on mount)
  const [rows, setRows] = useState(initialDeposits)
  const loadRef = useRef<() => Promise<void>>()

  const load = useCallback(async () => {
    try {
      const j = await apiFetch<any>('/api/deposits')
      setRows(j.items || [])
    } catch (e: any) {
      show({
        title: 'خطا',
        description: 'خطا در بارگذاری سوابق',
        variant: 'error'
      })
    }
  }, [show])

  // Store load function in ref for parent access
  useEffect(() => {
    loadRef.current = load
  }, [load])

  // ✅ FIXED: Only listen for events, don't fetch on mount (use initialDeposits from server)
  useEffect(() => {
    const handleDepositSubmitted = () => {
      load()
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('deposit-submitted', handleDepositSubmitted)
      return () => {
        window.removeEventListener('deposit-submitted', handleDepositSubmitted)
      }
    }
  }, [load])

  return (
    <section className="space-y-3">
      <h2 className="heading-gold text-lg font-semibold">سوابق واریز</h2>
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
            render: (r: any) => formatDepositStatusFa(r.status)
          },
          {
            key: 'reference',
            header: 'شماره پیگیری',
            className: 'hidden sm:table-cell'
          }
        ]}
        data={rows}
      />
    </section>
  )
}
