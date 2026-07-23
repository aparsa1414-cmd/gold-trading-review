'use client'
import * as React from 'react'
import { Input } from '@/components/ui/input'

interface Props {
  value: string
  onChange: (value: string) => void
  label: string
  placeholder?: string
  disabled?: boolean
}

function formatWithSeparators(value: string): string {
  const cleaned = value.replace(/[^0-9]/g, '')
  if (!cleaned) return ''
  const num = parseInt(cleaned, 10)
  if (isNaN(num)) return cleaned
  return num.toLocaleString('en-US')
}

function stripSeparators(value: string): string {
  return value.replace(/,/g, '')
}

export function MoneyInput({ value, onChange, label, placeholder, disabled }: Props) {
  const [displayValue, setDisplayValue] = React.useState('')

  React.useEffect(() => {
    if (value === '' || value === '0') {
      setDisplayValue('')
    } else if (stripSeparators(displayValue) !== value) {
      setDisplayValue(formatWithSeparators(value))
    }
  }, [value])

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/[^0-9,]/g, '')
    const cleaned = stripSeparators(raw)
    setDisplayValue(formatWithSeparators(cleaned))
    onChange(cleaned)
  }

  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-foreground">
        {label}
      </label>
      <Input
        inputMode="numeric"
        value={displayValue}
        onChange={handleChange}
        placeholder={placeholder}
        disabled={disabled}
        className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
    </div>
  )
}
