import { cn } from '@/lib/utils'

interface SpinnerProps {
  size?: number | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  variant?: 'default' | 'gold' | 'white'
}

const sizeMap = {
  sm: 16,
  md: 24,
  lg: 32,
  xl: 48
}

export function Spinner({
  size = 'md',
  className,
  variant = 'default'
}: SpinnerProps) {
  const resolvedSize = typeof size === 'number' ? size : sizeMap[size]

  const variantColors = {
    default: 'text-blue-600 dark:text-amber-500',
    gold: 'text-amber-500',
    white: 'text-white'
  }

  return (
    <div
      className={cn('inline-flex items-center justify-center', className)}
      role="status"
      aria-label="در حال بارگذاری"
    >
      <svg
        width={resolvedSize}
        height={resolvedSize}
        viewBox="0 0 24 24"
        className={cn('animate-spin', variantColors[variant])}
      >
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="3"
          fill="none"
          className="opacity-20"
        />
        <path
          d="M22 12a10 10 0 0 1-10 10"
          stroke="currentColor"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
      <span className="sr-only">در حال بارگذاری...</span>
    </div>
  )
}

// Loading overlay component
export function LoadingOverlay({
  message = 'در حال بارگذاری...'
}: {
  message?: string
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-sm dark:bg-slate-900/80">
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-700 dark:bg-slate-800">
        <Spinner size="xl" variant="gold" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          {message}
        </p>
      </div>
    </div>
  )
}

// Button loading spinner (smaller, for inline use)
export function ButtonSpinner({ className }: { className?: string }) {
  return <Spinner size="sm" className={className} variant="white" />
}
