import * as React from 'react'
import { cn } from '@/lib/utils'
import { Label } from './label'
import { AlertCircle, CheckCircle } from 'lucide-react'

interface FormFieldProps {
  label: string
  error?: string
  success?: string
  required?: boolean
  helpText?: string
  children: React.ReactNode
  className?: string
  labelClassName?: string
  errorId?: string
  helpId?: string
}

export function FormField({
  label,
  error,
  success,
  required,
  helpText,
  children,
  className,
  labelClassName,
  errorId,
  helpId
}: FormFieldProps) {
  const fieldId = React.useId()
  const errorIdFinal = errorId || `${fieldId}-error`
  const helpIdFinal = helpId || `${fieldId}-help`

  return (
    <div className={cn('space-y-2', className)}>
      <Label
        htmlFor={fieldId}
        className={cn(
          'text-sm font-semibold text-slate-700 dark:text-slate-300',
          error && 'text-rose-600 dark:text-rose-400',
          success && 'text-emerald-600 dark:text-emerald-400',
          labelClassName
        )}
      >
        {label}
        {required && (
          <span className="mr-1 text-rose-500" aria-label="فیلد الزامی">
            *
          </span>
        )}
      </Label>

      {React.isValidElement(children) &&
        React.cloneElement(children as React.ReactElement<any>, {
          id: fieldId,
          'aria-invalid': error ? 'true' : 'false',
          'aria-describedby': error
            ? errorIdFinal
            : helpText
              ? helpIdFinal
              : undefined,
          'aria-required': required,
          className: cn(
            children.props.className,
            error &&
              '!border-rose-400 focus:!border-rose-500 focus:!ring-rose-500/20',
            success &&
              '!border-emerald-400 focus:!border-emerald-500 focus:!ring-emerald-500/20'
          )
        })}

      {helpText && !error && !success && (
        <p
          id={helpIdFinal}
          className="text-xs text-slate-500 dark:text-slate-400"
        >
          {helpText}
        </p>
      )}

      {success && (
        <p className="animate-fade-in flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
          <CheckCircle className="size-4" aria-hidden="true" />
          {success}
        </p>
      )}

      {error && (
        <p
          id={errorIdFinal}
          role="alert"
          className="animate-fade-in flex items-center gap-1.5 text-sm text-rose-600 dark:text-rose-400"
        >
          <AlertCircle className="size-4" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  )
}
