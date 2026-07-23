'use client'

interface SummaryData {
  totalProducts: number
  withV2Active: number
  needsPrice: number
  liveApiActive: number
}

export function PricingSummaryCards({ data }: { data: SummaryData }) {
  const cards = [
    {
      label: 'محصولات فعال',
      value: data.totalProducts,
      color: 'text-blue-600 dark:text-blue-400'
    },
    {
      label: 'دارای قیمت V2',
      value: data.withV2Active,
      color: 'text-green-600 dark:text-green-400'
    },
    {
      label: 'نیازمند تعریف قیمت',
      value: data.needsPrice,
      color: data.needsPrice > 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'
    },
    {
      label: 'قیمت زنده فعال',
      value: data.liveApiActive,
      color: 'text-amber-600 dark:text-amber-400'
    }
  ]

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-lg border bg-card p-4 text-center text-card-foreground shadow-sm"
        >
          <div className={`text-2xl font-bold ${card.color}`}>
            {card.value}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {card.label}
          </div>
        </div>
      ))}
    </div>
  )
}
