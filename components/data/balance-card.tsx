'use client'

// ✅ FIXED: Inline format function برای جلوگیری از webpack bundling errors
function formatCurrencyToman(amountToman: number): string {
  try {
    const n = Number.isFinite(amountToman) ? amountToman : 0
    return `${n.toLocaleString('fa-IR')} تومان`
  } catch {
    return `${amountToman} تومان`
  }
}

export function BalanceCard({
  title,
  amount
}: {
  title: string
  amount: number
}) {
  const isNegative = amount < 0
  return (
    <div
      className={`balance-card-golden rounded-lg border p-3 shadow-sm transition hover:shadow-md dark:bg-[#0e203f] sm:p-4 ${
        isNegative
          ? 'border-red-200 bg-red-50 dark:border-red-700'
          : 'bg-white dark:border-slate-700'
      }`}
    >
      <div
        className={`text-xs sm:text-sm ${
          isNegative
            ? 'text-red-600 dark:text-red-400'
            : 'text-muted-foreground'
        }`}
      >
        {isNegative ? title.replace('موجودی', 'بدهی') : title}
      </div>
      <div
        className={`mt-1 text-lg font-bold sm:text-xl lg:text-2xl ${
          isNegative
            ? 'text-red-900 dark:text-red-300'
            : 'text-slate-900 dark:text-amber-300'
        }`}
      >
        {/* ✅ FIXED: amount قبلاً به تومان است (از getCashBalance)، پس نیازی به تبدیل ندارد */}
        {formatCurrencyToman(amount)}
      </div>
    </div>
  )
}
