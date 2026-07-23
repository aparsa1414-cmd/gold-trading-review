import {
  formatCurrencyToman,
  formatDateJalali,
  rialToToman,
  formatTxTypeFa
} from '@/lib/format'

type Tx = { id: string; type: string; amount: number; createdAt: string }

export function TransactionList({ items }: { items: Tx[] }) {
  return (
    <ul className="hover-golden divide-y rounded-lg border bg-white dark:divide-slate-700 dark:border-slate-700 dark:bg-[#0e203f]">
      {items.map((tx, index) => (
        <li
          key={tx.id || `transaction-${index}`}
          className="transaction-item-golden flex items-center justify-between px-4 py-3 transition-colors hover:bg-muted/30 dark:hover:bg-slate-800/40"
        >
          <div className="text-sm">
            <div className="font-medium">{formatTxTypeFa(tx.type)}</div>
            <div className="text-xs text-muted-foreground">
              {formatDateJalali(tx.createdAt)}
            </div>
          </div>
          <div className="heading-gold text-sm font-semibold">
            {formatCurrencyToman(rialToToman(tx.amount))}
          </div>
        </li>
      ))}
    </ul>
  )
}
