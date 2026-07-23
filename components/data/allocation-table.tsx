type Row = { key: string; value: number }

export function AllocationTable({
  summary,
  unit = 'qty'
}: {
  summary: Record<string, number>
  unit?: 'qty' | 'weight'
}) {
  const rows: Row[] = Object.entries(summary)
    .map(([k, v]) => ({ key: k, value: Number(v) }))
    .filter((r) => r.value > 0) // فقط دارایی‌های با مقدار بیشتر از صفر
    .sort((a, b) => b.value - a.value) // مرتب‌سازی نزولی بر اساس مقدار

  const total = rows.reduce((sum, r) => sum + r.value, 0)
  const unitLabel = unit === 'weight' ? 'گرم' : 'عدد'

  return (
    <div className="rounded-lg border bg-white dark:border-slate-700 dark:bg-[#0e203f]">
      <div className="grid grid-cols-2 gap-2 border-b p-3 text-sm text-muted-foreground dark:border-slate-700">
        <div>نوع دارایی</div>
        <div className="text-left">
          {unit === 'weight' ? 'وزن (گرم)' : 'تعداد'}
        </div>
      </div>
      <div className="divide-y dark:divide-slate-700">
        {rows.length > 0 ? (
          <>
            {rows.map((r) => (
              <div
                key={r.key}
                className="grid grid-cols-2 gap-2 p-3 text-sm transition-colors hover:bg-muted/50 dark:hover:bg-slate-800/50"
              >
                <div className="font-medium">{r.key}</div>
                <div className="text-left">
                  <span className="font-medium">
                    {r.value.toLocaleString('fa-IR')}
                  </span>
                  <span className="mr-1 text-xs text-muted-foreground">
                    {unitLabel}
                  </span>
                </div>
              </div>
            ))}
            {total > 0 && (
              <div className="grid grid-cols-2 gap-2 border-t-2 border-amber-600 bg-amber-50/50 p-3 text-sm font-semibold dark:border-amber-500 dark:bg-amber-950/20">
                <div>جمع کل</div>
                <div className="text-left">
                  <span>{total.toLocaleString('fa-IR')}</span>
                  <span className="mr-1 text-xs text-muted-foreground">
                    {unitLabel}
                  </span>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="p-4 text-center text-sm text-muted-foreground">
            دارایی‌ای برای نمایش وجود ندارد
          </div>
        )}
      </div>
    </div>
  )
}
