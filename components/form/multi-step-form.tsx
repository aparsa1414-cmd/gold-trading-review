'use client'
import * as React from 'react'

type Step = {
  id: string
  title: string
  content: React.ReactNode
  validate?: () => Promise<boolean> | boolean
}

export function MultiStepForm({
  steps,
  onFinish
}: {
  steps: Step[]
  onFinish: () => void
}) {
  const [idx, setIdx] = React.useState(0)
  const current = steps[idx]

  const next = async () => {
    if (current.validate) {
      const ok = await current.validate()
      if (!ok) return
    }
    if (idx < steps.length - 1) setIdx((i) => i + 1)
    else onFinish()
  }
  const prev = () => setIdx((i) => Math.max(0, i - 1))

  return (
    <div className="space-y-4">
      <ol className="flex items-center justify-start gap-2 text-xs">
        {steps.map((s, i) => (
          <li
            key={s.id}
            className={`rounded-full px-2 py-1 ${i === idx ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}
          >
            {s.title}
          </li>
        ))}
      </ol>
      <div>{current.content}</div>
      <div className="flex justify-between">
        <button
          type="button"
          onClick={prev}
          className="rounded-md border px-3 py-1 text-sm"
          disabled={idx === 0}
        >
          قبلی
        </button>
        <button
          type="button"
          onClick={next}
          className="rounded-md bg-primary px-4 py-1 text-sm text-primary-foreground"
        >
          {idx < steps.length - 1 ? 'بعدی' : 'اتمام'}
        </button>
      </div>
    </div>
  )
}
