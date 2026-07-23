'use client'
import * as React from 'react'
import { toEnglishDigits, toPersianDigits } from '@/lib/persian'
import { cn } from '@/lib/utils'

export function OTPInput({
  length = 6,
  onComplete
}: {
  length?: number
  onComplete?: (code: string) => void
}) {
  const refs = React.useRef<Array<HTMLInputElement | null>>([])
  const [values, setValues] = React.useState<string[]>(Array(length).fill(''))

  const handleChange = (idx: number, val: string) => {
    const eng = toEnglishDigits(val).replace(/[^0-9]/g, '')
    setValues((prev) => {
      const next = [...prev]
      next[idx] = eng.slice(-1)
      if (eng && idx < length - 1) refs.current[idx + 1]?.focus()
      const code = next.join('')
      if (code.length === length) onComplete?.(code)
      return next
    })
  }

  const handleKeyDown = (
    idx: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'Backspace' && !values[idx] && idx > 0)
      refs.current[idx - 1]?.focus()
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const text = toEnglishDigits(e.clipboardData.getData('text')).replace(
      /\D/g,
      ''
    )
    if (!text) return
    const next = Array(length).fill('')
    for (let i = 0; i < length && i < text.length; i++) next[i] = text[i]
    setValues(next)
    if (text.length >= length) onComplete?.(text.slice(0, length))
  }

  return (
    <div className="flex gap-2" dir="ltr">
      {values.map((v, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          className={cn(
            'h-10 w-10 rounded-md border border-input bg-background text-center text-lg text-foreground transition-all focus:border-ring focus:ring-2 focus:ring-ring/20'
          )}
          maxLength={1}
          value={toPersianDigits(v)}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          inputMode="numeric"
          aria-label={`رقم ${i + 1}`}
        />
      ))}
    </div>
  )
}
