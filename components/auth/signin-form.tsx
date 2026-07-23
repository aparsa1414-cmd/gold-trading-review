'use client'
import * as React from 'react'
import { useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { toEnglishDigits } from '@/lib/persian'

// ✅ FIXED: Dynamically import client-only UI components
const Input = dynamic(
  () => import('@/components/ui/input').then((m) => ({ default: m.Input })),
  {
    ssr: false,
    loading: () => (
      <div className="h-12 w-full animate-pulse rounded-md border bg-white dark:bg-slate-900" />
    )
  }
)

const Button = dynamic(
  () => import('@/components/ui/button').then((m) => ({ default: m.Button })),
  {
    ssr: false,
    loading: () => (
      <div className="h-12 w-full animate-pulse rounded-lg bg-gradient-to-l from-yellow-400 to-yellow-600" />
    )
  }
)

interface SignInFormProps {
  branding: {
    name: string
    logoUrl?: string
    headerLogoUrl?: string
    loginBackgroundUrl?: string
  } | null
}

export function SignInForm({ branding }: SignInFormProps) {
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{
    phone?: string
    password?: string
  }>({})
  const [signInFn, setSignInFn] = useState<
    typeof import('next-auth/react').signIn | null
  >(null)

  // ✅ FIXED: Load signIn function on mount (client-side only)
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      import('next-auth/react').then((m) => setSignInFn(() => m.signIn))
    }
  }, [])

  const validateForm = () => {
    const errors: { phone?: string; password?: string } = {}

    if (!phone.trim()) {
      errors.phone = 'شماره موبایل الزامی است'
    } else if (!/^09\d{9}$/.test(phone.replace(/\s/g, ''))) {
      errors.phone = 'شماره موبایل باید 11 رقم و با 09 شروع شود'
    }

    if (!password.trim()) {
      errors.password = 'رمز عبور الزامی است'
    } else if (password.length < 6) {
      errors.password = 'رمز عبور باید حداقل 6 کاراکتر باشد'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const doSignIn = async () => {
    if (!signInFn) return

    setError(null)
    setFieldErrors({})

    if (!validateForm()) {
      return
    }

    try {
      setLoading(true)

      // ✅ FIXED: Normalize phone before sending (remove spaces, convert Persian/Arabic digits to English)
      // This ensures the phone format matches what the backend expects after toEnglishDigits()
      const normalizedPhone = toEnglishDigits(phone).replace(/\s+/g, '')

      const result = await signInFn('customer-password', {
        phone: normalizedPhone,
        password,
        callbackUrl: '/dashboard',
        redirect: false
      })

      if ((result as any)?.error) {
        const errorMessage = (result as any).error
        // ✅ UX: بهبود پیام‌های خطا - تبدیل error codes به پیام‌های کاربرپسند
        if (errorMessage === 'CredentialsSignin') {
          setError('شماره موبایل یا رمز عبور اشتباه است')
        } else if (errorMessage === 'CallbackRouteError') {
          setError('خطا در هدایت - لطفاً دوباره تلاش کنید')
        } else {
          // ✅ UX: استفاده از error handler برای پیام‌های بهتر
          const { getUserFriendlyErrorMessage } = await import(
            '@/lib/error-handler-ux'
          )
          setError(getUserFriendlyErrorMessage(errorMessage))
        }
        return
      }

      if ((result as any)?.ok || (result as any)?.url) {
        window.location.assign('/dashboard')
        return
      }

      setError('خطای غیرمنتظره - لطفاً دوباره تلاش کنید')
    } catch (e: any) {
      console.error('❌ Login error:', e)
      // ✅ UX: استفاده از error handler برای پیام‌های بهتر
      try {
        const { getUserFriendlyErrorMessage } = await import(
          '@/lib/error-handler-ux'
        )
        setError(getUserFriendlyErrorMessage(e))
      } catch {
        // Fallback در صورت خطا در import
        setError('خطا در اتصال - لطفاً اتصال اینترنت خود را بررسی کنید')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Logo & Title */}
      <div className="space-y-4 text-center">
        <Link href="/" className="inline-block">
          {branding?.logoUrl ? (
            <img
              src={branding.logoUrl}
              alt="لوگو"
              className="mx-auto h-20 w-20 rounded-2xl object-cover shadow-lg ring-4 ring-primary/20 transition-transform hover:scale-105"
            />
          ) : (
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-yellow-400 to-yellow-600 shadow-lg">
              <svg
                className="h-10 w-10 text-white"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
            </div>
          )}
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            خوش آمدید
          </h1>
          <p className="mt-2 text-base text-gray-600 dark:text-gray-400">
            {branding?.name ?? 'سامانه معاملات طلا'}
          </p>
        </div>
      </div>

      {/* Form */}
      <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            ورود به حساب کاربری
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            لطفاً شماره موبایل و رمز عبور خود را وارد کنید
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/20">
            <svg
              className="h-5 w-5 text-red-600 dark:text-red-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span className="text-sm text-red-600 dark:text-red-400">
              {error}
            </span>
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              شماره موبایل
            </label>
            <div className="relative">
              <Input
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value)
                  if (fieldErrors.phone) {
                    setFieldErrors((prev) => ({ ...prev, phone: undefined }))
                  }
                }}
                placeholder="09xxxxxxxxx"
                className={`h-12 pr-10 text-lg ${fieldErrors.phone ? 'border-red-500 focus:border-red-500' : ''}`}
                onKeyDown={(e) => e.key === 'Enter' && doSignIn()}
              />
              <svg
                className="absolute right-3 top-3.5 h-5 w-5 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                />
              </svg>
            </div>
            {fieldErrors.phone && (
              <div className="flex items-center gap-1 text-sm text-red-600 dark:text-red-400">
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                {fieldErrors.phone}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              رمز عبور
            </label>
            <div className="relative">
              <Input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }))
                  }
                }}
                placeholder="رمز عبور خود را وارد کنید"
                className={`h-12 pr-10 text-lg ${fieldErrors.password ? 'border-red-500 focus:border-red-500' : ''}`}
                onKeyDown={(e) => e.key === 'Enter' && doSignIn()}
              />
              <svg
                className="absolute right-3 top-3.5 h-5 w-5 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
            </div>
            {fieldErrors.password && (
              <div className="flex items-center gap-1 text-sm text-red-600 dark:text-red-400">
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                {fieldErrors.password}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <Link
              href="/auth/recover"
              className="text-sm font-medium text-primary transition-colors hover:text-primary/80"
            >
              فراموشی رمز عبور؟
            </Link>
          </div>

          <Button
            onClick={doSignIn}
            disabled={loading || !phone || !password || !signInFn}
            className="h-12 w-full bg-gradient-to-l from-yellow-400 to-yellow-600 text-base font-semibold text-gray-900 hover:from-yellow-500 hover:to-yellow-700 disabled:cursor-not-allowed disabled:from-gray-300 disabled:to-gray-400 disabled:text-gray-500 disabled:opacity-70"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg
                  className="h-5 w-5 animate-spin"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                در حال ورود...
              </span>
            ) : (
              'ورود به حساب کاربری'
            )}
          </Button>
        </div>
      </div>

      {/* Footer Links */}
      <div className="space-y-3 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm text-gray-600 transition-colors hover:text-primary dark:text-gray-400"
        >
          بازگشت به صفحه اصلی
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </Link>
        <div className="text-sm text-gray-500 dark:text-gray-500">
          برای ورود به پنل مدیریت{' '}
          <Link
            href="/auth/admin"
            className="font-medium text-primary hover:underline"
          >
            اینجا کلیک کنید
          </Link>
        </div>
      </div>
    </>
  )
}
