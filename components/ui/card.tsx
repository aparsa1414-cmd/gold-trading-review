import * as React from 'react'
import { cn } from '@/lib/utils'

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border-2 transition-all duration-300 ease-out',
        // Light mode
        'border-slate-200/80 bg-white shadow-sm',
        'hover:-translate-y-0.5 hover:border-slate-300/80 hover:shadow-xl hover:shadow-slate-200/50',
        // Dark mode
        'dark:border-slate-700/50 dark:bg-gradient-to-br dark:from-[#0e203f] dark:to-[#0a1830] dark:text-white',
        'dark:hover:border-amber-500/40 dark:hover:shadow-xl dark:hover:shadow-amber-500/10',
        className
      )}
      {...props}
    />
  )
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('flex flex-col gap-2 p-5 pb-3', className)} {...props} />
  )
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        'text-lg font-bold leading-tight tracking-tight text-slate-800 dark:text-white',
        className
      )}
      {...props}
    />
  )
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('text-sm text-slate-500 dark:text-slate-400', className)}
      {...props}
    />
  )
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 pt-0', className)} {...props} />
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 border-t border-slate-100 p-5 pt-3 dark:border-slate-700/50',
        className
      )}
      {...props}
    />
  )
}

// New: Compact card variant
export function CompactCard({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-xl border transition-all duration-200',
        'border-slate-200 bg-white shadow-sm hover:shadow-md',
        'dark:border-slate-700 dark:bg-slate-800/50 dark:text-white dark:hover:border-slate-600',
        className
      )}
      {...props}
    />
  )
}

// New: Feature card with highlight
export function FeatureCard({
  className,
  highlight,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { highlight?: boolean }) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border-2 transition-all duration-300',
        'bg-white shadow-lg',
        highlight
          ? 'border-amber-500 ring-4 ring-amber-500/20 dark:ring-amber-500/10'
          : 'border-slate-200 hover:border-slate-300',
        'dark:bg-gradient-to-br dark:from-slate-800 dark:to-slate-900 dark:text-white',
        highlight
          ? 'dark:border-amber-500'
          : 'dark:border-slate-700 dark:hover:border-slate-600',
        className
      )}
      {...props}
    />
  )
}
