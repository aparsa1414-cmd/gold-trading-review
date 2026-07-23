'use client'
import * as React from 'react'
import {
  formatNumber,
  parseNumber,
  toEnglishDigits,
  toPersianDigits
} from '@/lib/persian'
import { cn } from '@/lib/utils'

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value'> & {
  usePersianDigits?: boolean
  onValueChange?: (num: number) => void
  allowDecimals?: boolean
  maxFractionDigits?: number
  maxDigits?: number
  value?: number | string | ''
}

export function PersianNumberInput({
  className,
  value,
  onChange,
  onValueChange,
  usePersianDigits = true,
  allowDecimals = true,
  maxFractionDigits,
  maxDigits,
  ...props
}: Props) {
  const [display, setDisplay] = React.useState<string>('')
  const effectiveMaxFractionDigits = allowDecimals
    ? typeof maxFractionDigits === 'number'
      ? maxFractionDigits
      : undefined
    : 0

  React.useEffect(() => {
    if (value === '' || value === null || value === undefined) {
      setDisplay('')
    } else if (typeof value === 'number') {
      // Don't auto-format, just convert to Persian digits if needed
      const numStr = value.toString()
      setDisplay(usePersianDigits ? toPersianDigits(numStr) : numStr)
    } else if (typeof value === 'string') {
      // Don't auto-format, just convert to Persian digits if needed
      setDisplay(usePersianDigits ? toPersianDigits(value) : value)
    }
  }, [value, usePersianDigits])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value

    // If empty, clear display and call with 0
    if (raw === '' || raw === null) {
      setDisplay('')
      onValueChange?.(0)
      return
    }

    const rawEng = toEnglishDigits(raw).replace(/\u066B|\u060C/g, '.')

    // Parse number first
    const num = parseNumber(raw, allowDecimals)

    // Check max digits if specified
    if (maxDigits && !isNaN(num) && num !== 0) {
      const numStr = Math.floor(Math.abs(num)).toString()
      if (numStr.length > maxDigits) {
        return // Don't update if exceeds max
      }
    }

    // Don't auto-format numbers - let user type freely
    // Only convert to Persian digits if needed
    let displayValue = raw
    if (usePersianDigits) {
      displayValue = toPersianDigits(raw)
    }

    setDisplay(displayValue)
    onValueChange?.(num)
  }

  const handleKeyDown = (_e: React.KeyboardEvent<HTMLInputElement>) => {
    // Let user type freely; we sanitize onChange via parseNumber and re-format for display.
  }

  return (
    <input
      type="text"
      inputMode={allowDecimals ? 'decimal' : 'numeric'}
      dir="ltr"
      className={cn(
        'h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20',
        className
      )}
      value={display}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      {...props}
    />
  )
}
