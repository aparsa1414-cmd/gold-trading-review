'use client'
import * as React from 'react'

type Column<T> = {
  key: keyof T
  header: string
  render?: (row: T) => React.ReactNode
  className?: string
}

export function DataTable<T extends Record<string, any>>({
  columns,
  data
}: {
  columns: Array<Column<T>>
  data: T[]
}) {
  const [query, setQuery] = React.useState('')
  const [sortKey, setSortKey] = React.useState<keyof T | null>(null)
  const [asc, setAsc] = React.useState(true)

  const filtered = React.useMemo(() => {
    if (!query) return data
    const q = query.toLowerCase()
    return data.filter((row) =>
      Object.values(row).some((v) => String(v).toLowerCase().includes(q))
    )
  }, [query, data])

  const sorted = React.useMemo(() => {
    if (!sortKey) return filtered
    return [...filtered].sort((a, b) => {
      const av = a[sortKey] as any
      const bv = b[sortKey] as any
      if (av === bv) return 0
      return (av > bv ? 1 : -1) * (asc ? 1 : -1)
    })
  }, [filtered, sortKey, asc])

  const onSort = (k: keyof T) => {
    if (sortKey === k) setAsc((s) => !s)
    else {
      setSortKey(k)
      setAsc(true)
    }
  }

  return (
    <div className="space-y-3">
      <input
        className="h-9 w-full rounded-md border px-3 py-1 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        placeholder="جستجو"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="overflow-x-auto rounded-lg border dark:border-slate-700 dark:bg-[#0e203f]">
        <table className="w-full text-sm dark:text-white">
          <thead className="bg-muted dark:bg-slate-800/60 dark:text-slate-200">
            <tr>
              {columns.map((c) => (
                <th
                  key={String(c.key)}
                  className={
                    "px-3 py-2 text-right font-medium" +
                    (c.className ? ` ${c.className}` : '')
                  }
                >
                  <button
                    className="hover:underline"
                    onClick={() => onSort(c.key)}
                  >
                    {c.header}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="dark:divide-slate-700 dark:text-white">
            {sorted.map((row, idx) => (
              <tr
                key={idx}
                className="border-t transition-colors hover:bg-muted/30 dark:border-slate-700 dark:hover:bg-slate-800/40"
              >
                {columns.map((c) => (
                  <td
                    key={String(c.key)}
                    className={
                      "px-3 py-2" + (c.className ? ` ${c.className}` : '')
                    }
                  >
                    {c.render ? c.render(row) : String(row[c.key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
