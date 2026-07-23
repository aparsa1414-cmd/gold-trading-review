'use client'
import * as React from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { PersianNumberInput } from '@/components/form/persian-number-input'
import { Button } from '@/components/ui/button'
import { OTPInput } from '@/components/form/otp-input'
import { useNotify } from '@/hooks/useNotify'
import { apiPostJson } from '@/lib/api'
import { tomanToRial } from '@/lib/format'

const schema = z.object({
  amount: z.number().positive('مبلغ نامعتبر'),
  iban: z.string().min(10, 'شماره شبا/کارت نامعتبر')
})
type Form = z.infer<typeof schema>

interface WithdrawFormProps {
  onWithdrawSubmitted?: () => void
}

export function WithdrawForm({ onWithdrawSubmitted }: WithdrawFormProps) {
  const { show } = useNotify()
  const [pendingId, setPendingId] = React.useState<string | null>(null)
  const {
    setValue,
    handleSubmit,
    formState: { errors },
    reset
  } = useForm<Form>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: Form) => {
    try {
      const j = await apiPostJson<any>('/api/withdrawals', data)
      if (j && j.ok) {
        setPendingId(j.id)
        show({ title: 'کد تایید ارسال شد', variant: 'success' })
      } else {
        show({
          title: 'خطا',
          description: j?.message || 'خطا در ثبت درخواست',
          variant: 'error'
        })
      }
    } catch (e: any) {
      show({
        title: 'خطا',
        description: e?.message || 'خطا در ثبت درخواست',
        variant: 'error'
      })
    }
  }

  const verify = async (code: string) => {
    if (!pendingId) return
    try {
      const j = await apiPostJson<any>(`/api/withdrawals/${pendingId}/verify`, {
        code
      })
      if (j && j.ok) {
        show({ title: 'درخواست برداشت ثبت شد', variant: 'success' })
        setPendingId(null)
        reset()
        // Trigger refresh of withdrawal list
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('withdrawal-submitted'))
        }
        onWithdrawSubmitted?.()
      } else {
        show({
          title: 'خطا',
          description: j?.message || 'خطا در تایید برداشت',
          variant: 'error'
        })
      }
    } catch (e: any) {
      show({
        title: 'خطا',
        description: e?.message || 'خطا در تایید برداشت',
        variant: 'error'
      })
    }
  }

  return (
    <>
      {!pendingId ? (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-3 rounded-lg border p-4 dark:border-slate-700 dark:bg-[#0e203f]"
        >
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm dark:text-slate-300">
                مبلغ (تومان)
              </label>
              <PersianNumberInput
                allowDecimals={false}
                maxFractionDigits={0}
                onValueChange={(n) => {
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
                <div className="text-xs text-red-600">
                  {errors.amount.message}
                </div>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-sm dark:text-slate-300">
                شماره شبا/کارت
              </label>
              <input
                className="h-9 w-full rounded-md border px-3 py-1 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                onChange={(e) =>
                  setValue('iban', e.target.value, { shouldValidate: true })
                }
              />
              {errors.iban && (
                <div className="text-xs text-red-600">
                  {errors.iban.message}
                </div>
              )}
            </div>
          </div>
          <Button type="submit" className="w-full">
            ارسال کد تایید
          </Button>
        </form>
      ) : (
        <div className="space-y-3 rounded-lg border p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="text-sm dark:text-slate-300">
            کد تایید برداشت را وارد کنید
          </div>
          <OTPInput onComplete={verify} />
          <Button
            variant="outline"
            onClick={() => {
              setPendingId(null)
              reset()
            }}
            className="mt-2 w-full"
          >
            انصراف
          </Button>
        </div>
      )}
    </>
  )
}
