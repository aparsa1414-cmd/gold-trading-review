import { TransactionList } from '@/components/data/transaction-list'
import { useMemo } from 'react'

type Tx = { id: string; type: string; amount: number; createdAt: string }

export function RecentTransactions({ items }: { items: Tx[] }) {
  // Ensure unique IDs and filter out invalid items
  const validItems = useMemo(() => {
    return items
      .filter((item) => item && typeof item === 'object')
      .map((item, index) => ({
        ...item,
        id: item.id || `tx-${index}-${Date.now()}`,
        type: item.type || 'UNKNOWN',
        amount: Number(item.amount) || 0,
        createdAt: item.createdAt || new Date().toISOString()
      }))
  }, [items])

  return (
    <div className="chart-container-golden space-y-3">
      <h2 className="text-lg font-semibold">تراکنش‌های اخیر</h2>
      <TransactionList items={validItems} />
    </div>
  )
}
