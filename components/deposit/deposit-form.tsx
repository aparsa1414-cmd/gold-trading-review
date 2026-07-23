'use client'
import * as React from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { PersianNumberInput } from '@/components/form/persian-number-input'
import { FileUpload } from '@/components/form/file-upload'
import { Button } from '@/components/ui/button'
import { useNotify } from '@/hooks/useNotify'
import { apiFetch } from '@/lib/api'
import { tomanToRial } from '@/lib/format'

const schema = z.object({
  amount: z.number().min(1, 'مبلغ باید بیشتر از صفر باشد'),
  bank: z.string().min(2, 'بانک را وارد کنید'),
  trackingNumber: z.string().optional()
})

type Form = z.infer<typeof schema>

interface DepositFormProps {
  onDepositSubmitted?: () => void
}

export function DepositForm({ onDepositSubmitted }: DepositFormProps) {
  const { show } = useNotify()
  const [files, setFiles] = React.useState<File[]>([])
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
    reset
  } = useForm<Form>({
    resolver: zodResolver(schema),
    mode: 'onChange'
  })

  const onSubmit = async (data: Form) => {
    try {
      if (!data.amount || data.amount <= 0) {
        show({
          title: 'خطا',
          description: 'مبلغ نامعتبر است',
          variant: 'error'
        })
        return
      }

      if (!data.bank || data.bank.trim().length < 2) {
        show({
          title: 'خطا',
          description: 'نام بانک را وارد کنید',
          variant: 'error'
        })
        return
      }

      const form = new FormData()
      form.append('amount', String(data.amount))
      form.append('bank', data.bank)
      form.append('trackingNumber', data.trackingNumber || '')
      if (files[0]) form.append('receipt', files[0])

      const response = await apiFetch('/api/deposits', {
        method: 'POST',
        body: form
      })

      if (response && response.ok) {
        show({ title: 'درخواست ثبت شد', variant: 'success' })
        reset()
        setFiles([])
        // Trigger refresh of deposit list
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('deposit-submitted'))
        }
        onDepositSubmitted?.()
      } else {
        show({
          title: 'خطا',
          description: response?.message || 'خطا در ثبت درخواست',
          variant: 'error'
        })
      }
    } catch (e: any) {
      console.error('Deposit error:', e)
      show({
        title: 'خطا',
        description: e?.message || 'خطا در ثبت درخواست',
        variant: 'error'
      })
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-3 rounded-lg border p-4 dark:border-slate-700 dark:bg-[#0e203f]"
    >
      <div className="grid gap-3 md:grid-cols-3">
        <div className="space-y-1">
          <label className="text-sm dark:text-slate-300">مبلغ (تومان)</label>
          <PersianNumberInput
            allowDecimals={false}
            maxFractionDigits={0}
            onValueChange={(n) => {
              // Only convert if the number is valid and positive
              if (n && n > 0 && Number.isFinite(n)) {
                setValue('amount', tomanToRial(n), { shouldValidate: true })
              } else {
                setValue('amount', 0, { shouldValidate: true })
              }
            }}
          />
          <div className="mt-1 text-xs text-gray-500">
            مبلغ را به تومان وارد کنید (1 تومان = 10 ریال)
          </div>
          {errors.amount && (
            <div className="text-xs text-red-600">{errors.amount.message}</div>
          )}
        </div>
        <div className="space-y-1">
          <label className="text-sm dark:text-slate-300">بانک</label>
          <input
            className="h-9 w-full rounded-md border px-3 py-1 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            {...register('bank')}
          />
          {errors.bank && (
            <div className="text-xs text-red-600">{errors.bank.message}</div>
          )}
        </div>
        <div className="space-y-1">
          <label className="text-sm dark:text-slate-300">
            شماره پیگیری (اختیاری)
          </label>
          <input
            className="h-9 w-full rounded-md border px-3 py-1 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            {...register('trackingNumber', { required: false })}
          />
        </div>
      </div>
      <div>
        <label className="text-sm">رسید واریز</label>
        <FileUpload accept="image/*" onFiles={(fs) => setFiles(fs)} />
      </div>
      <Button type="submit" className="w-full">
        ثبت درخواست
      </Button>
    </form>
  )
}
