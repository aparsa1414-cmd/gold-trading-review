import * as React from 'react'
import { cn } from '@/lib/utils'

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean
  icon?: React.ReactNode
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', error, icon, ...props }, ref) => {
    const numberDefaults =
      type === 'number'
        ? {
            step: (props as any).step ?? 'any',
            inputMode: (props as any).inputMode ?? 'decimal'
          }
        : {}

    const inputElement = (
      <input
        type={type}
        className={cn(
          'flex h-11 w-full rounded-xl border-2 px-4 py-2.5 text-sm transition-all duration-200',
          // Base styles
          'bg-white placeholder:text-slate-400',
          // Border states
          error
            ? 'border-rose-400 focus-visible:border-rose-500 focus-visible:ring-rose-500/20'
            : 'border-slate-200 hover:border-slate-300 focus-visible:border-blue-500 focus-visible:ring-blue-500/20',
          // Focus
          'focus-visible:outline-none focus-visible:ring-4',
          // Disabled
          'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-50',
          // Dark mode
          'dark:bg-slate-800/50 dark:text-white dark:placeholder:text-slate-500',
          error
            ? 'dark:border-rose-500/50 dark:focus-visible:border-rose-500 dark:focus-visible:ring-rose-500/20'
            : 'dark:border-slate-600 dark:hover:border-slate-500 dark:focus-visible:border-amber-500 dark:focus-visible:ring-amber-500/20',
          // Icon padding
          icon && 'pe-11',
          className
        )}
        ref={ref}
        aria-invalid={error ? 'true' : undefined}
        {...numberDefaults}
        {...props}
        suppressHydrationWarning
      />
    )

    if (icon) {
      return (
        <div className="relative">
          {inputElement}
          <div className="pointer-events-none absolute inset-y-0 end-0 flex items-center pe-3 text-slate-400 dark:text-slate-500">
            {icon}
          </div>
        </div>
      )
    }

    return inputElement
  }
)
Input.displayName = 'Input'

export { Input }
