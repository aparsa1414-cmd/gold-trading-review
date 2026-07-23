import { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Inbox, Search, FileX, AlertCircle } from 'lucide-react'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
  variant?: 'default' | 'search' | 'error' | 'minimal'
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  variant = 'default'
}: EmptyStateProps) {
  // Default icons based on variant
  const defaultIcons = {
    default: <Inbox className="size-12" />,
    search: <Search className="size-12" />,
    error: <AlertCircle className="size-12" />,
    minimal: <FileX className="size-10" />
  }

  const variantStyles = {
    default: 'py-16',
    search: 'py-12',
    error: 'py-12',
    minimal: 'py-8'
  }

  const iconColors = {
    default: 'text-amber-500/60 dark:text-amber-400/50',
    search: 'text-blue-500/60 dark:text-blue-400/50',
    error: 'text-rose-500/60 dark:text-rose-400/50',
    minimal: 'text-slate-400 dark:text-slate-500'
  }

  const displayIcon = icon || defaultIcons[variant]

  return (
    <div
      className={cn(
        'animate-fade-in flex flex-col items-center justify-center px-4 text-center',
        variantStyles[variant],
        className
      )}
    >
      {/* Decorative background */}
      <div className="relative mb-6">
        {/* Glow effect */}
        <div
          className={cn(
            'absolute inset-0 scale-150 rounded-full opacity-30 blur-2xl',
            variant === 'default' && 'bg-amber-500/20',
            variant === 'search' && 'bg-blue-500/20',
            variant === 'error' && 'bg-rose-500/20',
            variant === 'minimal' && 'bg-slate-500/10'
          )}
        />

        {/* Icon container */}
        <div
          className={cn(
            'relative rounded-2xl p-5',
            variant === 'default' &&
              'border border-amber-200/50 bg-gradient-to-br from-amber-50 to-amber-100/50 dark:border-amber-500/20 dark:from-amber-500/10 dark:to-amber-500/5',
            variant === 'search' &&
              'border border-blue-200/50 bg-gradient-to-br from-blue-50 to-blue-100/50 dark:border-blue-500/20 dark:from-blue-500/10 dark:to-blue-500/5',
            variant === 'error' &&
              'border border-rose-200/50 bg-gradient-to-br from-rose-50 to-rose-100/50 dark:border-rose-500/20 dark:from-rose-500/10 dark:to-rose-500/5',
            variant === 'minimal' && 'bg-slate-100 dark:bg-slate-800/50'
          )}
        >
          <div
            className={cn(
              'transition-transform hover:scale-110',
              iconColors[variant]
            )}
          >
            {displayIcon}
          </div>
        </div>
      </div>

      {/* Title */}
      <h3 className="mb-2 text-lg font-bold text-slate-800 dark:text-white">
        {title}
      </h3>

      {/* Description */}
      {description && (
        <p className="mb-6 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          {description}
        </p>
      )}

      {/* Action */}
      {action && (
        <div
          className="animate-fade-in-up mt-2"
          style={{ animationDelay: '100ms' }}
        >
          {action}
        </div>
      )}
    </div>
  )
}

// Pre-configured empty states for common use cases
export function NoDataState({
  title = 'داده‌ای یافت نشد',
  description = 'هنوز اطلاعاتی برای نمایش وجود ندارد.',
  action
}: Partial<EmptyStateProps>) {
  return (
    <EmptyState
      title={title}
      description={description}
      action={action}
      variant="default"
    />
  )
}

export function NoSearchResultsState({
  title = 'نتیجه‌ای یافت نشد',
  description = 'عبارت جستجوی دیگری را امتحان کنید.',
  action
}: Partial<EmptyStateProps>) {
  return (
    <EmptyState
      title={title}
      description={description}
      action={action}
      variant="search"
    />
  )
}

export function ErrorState({
  title = 'خطایی رخ داد',
  description = 'لطفاً دوباره تلاش کنید یا با پشتیبانی تماس بگیرید.',
  action
}: Partial<EmptyStateProps>) {
  return (
    <EmptyState
      title={title}
      description={description}
      action={action}
      variant="error"
    />
  )
}
