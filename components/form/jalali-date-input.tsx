'use client'
import * as React from 'react'
import * as jalaali from 'jalaali-js'

function toGregorian(yyyy: number, mm: number, dd: number) {
  const g = jalaali.toGregorian(yyyy, mm, dd)
  return new Date(g.gy, g.gm - 1, g.gd)
}

function parseJalali(input: string): Date | null {
  // expects yyyy-mm-dd in Jalali
  const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(input)
  if (!m) return null
  const jy = Number(m[1])
  const jm = Number(m[2])
  const jd = Number(m[3])
  try {
    return toGregorian(jy, jm, jd)
  } catch {
    return null
  }
}

export function JalaliDateInput({
  value,
  onChange
}: {
  value?: string
  onChange?: (iso: string) => void
}) {
  const [local, setLocal] = React.useState<string>(value ?? '')

  React.useEffect(() => {
    if (value) setLocal(value)
  }, [value])

  const handle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value
    setLocal(v)
    const g = parseJalali(v)
    if (g && onChange) onChange(g.toISOString().slice(0, 10))
  }

  return (
    <input
      className="h-9 w-full rounded-md border px-2 text-sm"
      placeholder="YYYY-MM-DD (شمسی)"
      value={local}
      onChange={handle}
    />
  )
}
