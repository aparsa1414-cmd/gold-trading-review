'use client'

import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed active:scale-[0.98] select-none',
  {
    variants: {
      variant: {
        default:
          'bg-gradient-to-br from-blue-500 via-blue-600 to-blue-700 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 hover:from-blue-600 hover:to-blue-800 focus-visible:ring-blue-500 dark:from-amber-500 dark:via-amber-500 dark:to-amber-600 dark:shadow-amber-500/20 dark:hover:shadow-amber-500/30 dark:hover:from-amber-400 dark:hover:to-amber-600 dark:focus-visible:ring-amber-500',
        secondary:
          'bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 text-slate-700 shadow-md hover:shadow-lg border border-slate-200/80 hover:border-slate-300 hover:from-white hover:to-slate-200 focus-visible:ring-slate-400 dark:from-slate-700 dark:via-slate-700 dark:to-slate-800 dark:text-slate-200 dark:border-slate-600/50 dark:hover:from-slate-600 dark:hover:to-slate-700 dark:focus-visible:ring-slate-500',
        outline:
          'border-2 border-blue-500/80 bg-transparent text-blue-600 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-600 focus-visible:ring-blue-500 dark:border-amber-500/80 dark:text-amber-400 dark:hover:bg-amber-500/10 dark:hover:text-amber-300 dark:hover:border-amber-400 dark:focus-visible:ring-amber-500',
        ghost:
          'text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-slate-400 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 dark:focus-visible:ring-slate-500',
        link: 'text-blue-600 underline-offset-4 hover:underline hover:text-blue-700 focus-visible:ring-blue-500 dark:text-amber-400 dark:hover:text-amber-300 dark:focus-visible:ring-amber-500 p-0 h-auto',
        destructive:
          'bg-gradient-to-br from-red-500 via-red-600 to-red-700 text-white shadow-lg shadow-red-500/25 hover:shadow-xl hover:shadow-red-500/30 hover:from-red-600 hover:to-red-800 focus-visible:ring-red-500',
        success:
          'bg-gradient-to-br from-emerald-500 via-emerald-600 to-emerald-700 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl hover:shadow-emerald-500/30 hover:from-emerald-600 hover:to-emerald-800 focus-visible:ring-emerald-500'
      },
      size: {
        default: 'h-11 px-6 py-2.5 min-w-[44px]',
        sm: 'h-9 rounded-lg px-4 text-xs min-w-[44px]',
        lg: 'h-13 rounded-xl px-8 py-3 text-base min-w-[44px]',
        icon: 'size-11 p-0'
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, type = 'button', ...props },
    ref
  ) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { buttonVariants }
