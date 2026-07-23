'use client'
import * as React from 'react'
import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export default function RecoverPage() {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [pass, setPass] = useState('')
  const [step, setStep] = useState<'phone' | 'code' | 'reset'>('phone')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  const passwordErrorToFa = (code: string) => {
    switch (code) {
      case 'too_short':
        return 'رمز باید حداقل ۱۰ کاراکتر باشد'
      case 'missing_upper':
        return 'حداقل یک حرف بزرگ (A-Z) لازم است'
      case 'missing_lower':
        return 'حداقل یک حرف کوچک (a-z) لازم است'
      case 'missing_digit':
        return 'حداقل یک عدد لازم است'
      case 'missing_symbol':
        return 'حداقل یک نماد (مثل !@#) لازم است'
      case 'too_common':
        return 'رمز انتخابی خیلی قابل حدس است'
      case 'repeating_chars':
        return 'تکرار زیاد یک کاراکتر مجاز نیست'
      case 'numeric_only':
        return 'رمز فقط عددی مجاز نیست'
      default:
        return 'رمز عبور معتبر نیست'
    }
  }

  const reqCode = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/auth/password/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone })
      })
      const data = await res.json()
      if (!data.ok) throw new Error(data.message ?? 'خطا در ارسال کد')
      setOk('اگر حسابی با این شماره وجود داشته باشد، کد بازیابی ارسال می‌شود.')
      setStep('code')
      setError(null)
    } catch (e: any) {
      setError(e?.message ?? 'خطا')
    } finally {
      setLoading(false)
    }
  }

  const verify = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/auth/password/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code })
      })
      const data = await res.json()
      if (!data.ok) throw new Error(data.message ?? 'کد نامعتبر است')
      setStep('reset')
      setError(null)
    } catch (e: any) {
      setError(e?.message ?? 'خطا')
    } finally {
      setLoading(false)
    }
  }

  const reset = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/auth/password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code, newPassword: pass })
      })
      const data = await res.json()
      if (!data.ok) {
        if (Array.isArray(data.details) && data.details.length) {
          throw new Error(data.details.map(passwordErrorToFa).join('، '))
        }
        throw new Error(data.message ?? 'خطا در تغییر رمز')
      }
      setOk('رمز عبور با موفقیت تغییر کرد')
      setError(null)
    } catch (e: any) {
      setError(e?.message ?? 'خطا')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="container max-w-md space-y-6 py-10">
      <h1 className="text-2xl font-bold">بازیابی رمز عبور</h1>
      {error && <div className="text-sm text-red-600">{error}</div>}
      {ok && <div className="text-sm text-green-700">{ok}</div>}
      {step === 'phone' && (
        <div className="space-y-3">
          <label className="text-sm">شماره موبایل</label>
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="09xxxxxxxxx"
          />
          <Button
            onClick={reqCode}
            disabled={loading || !phone}
            className="w-full"
          >
            ارسال کد
          </Button>
        </div>
      )}
      {step === 'code' && (
        <div className="space-y-3">
          <label className="text-sm">کد تایید</label>
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="کد ۶ رقمی"
          />
          <Button
            onClick={verify}
            disabled={loading || !code}
            className="w-full"
          >
            تایید
          </Button>
        </div>
      )}
      {step === 'reset' && (
        <div className="space-y-3">
          <label className="text-sm">رمز جدید</label>
          <Input
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder="حداقل ۱۰ کاراکتر + حروف بزرگ/کوچک + عدد + نماد"
            type="password"
          />
          <Button
            onClick={reset}
            disabled={loading || pass.length < 10}
            className="w-full"
          >
            ثبت رمز جدید
          </Button>
        </div>
      )}
    </main>
  )
}
