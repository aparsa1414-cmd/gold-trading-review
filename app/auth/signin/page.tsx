'use client'
import * as React from 'react'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'

// ✅ FIXED: Dynamically import the entire form component to prevent SSR evaluation
// This ensures all client-only modules (next-auth/react, Radix UI) are only loaded client-side
const SignInForm = dynamic(
  () =>
    import('@/components/auth/signin-form').then((m) => ({
      default: m.SignInForm
    })),
  {
    ssr: false,
    loading: () => (
      <div className="w-full max-w-md space-y-8">
        <div className="mx-auto h-20 w-20 animate-pulse rounded-2xl bg-muted" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
    )
  }
)

export default function SignInPage() {
  const [branding, setBranding] = useState<{
    name: string
    logoUrl?: string
    headerLogoUrl?: string
    loginBackgroundUrl?: string
  } | null>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const load = async () => {
      try {
        try {
          const cached = sessionStorage.getItem('themeBranding')
          if (cached) {
            const parsed = JSON.parse(cached)
            if (parsed && typeof parsed.name === 'string') {
              setBranding(parsed)
              return
            }
          }
        } catch {}

        const r = await fetch('/api/theme')
        const j = await r.json().catch(() => null)
        if (j) {
          const next = {
            name: j.siteName,
            logoUrl: j.logoUrl,
            headerLogoUrl: j.headerLogoUrl,
            loginBackgroundUrl: j.loginBackgroundUrl
          }
          setBranding(next)
          try {
            sessionStorage.setItem('themeBranding', JSON.stringify(next))
          } catch {}
        }
      } catch {}
    }
    load()
    try {
      document.documentElement.classList.remove('dark')
    } catch {}
  }, [])

  return (
    <main className="flex min-h-screen">
      {/* Right Side - Form */}
      <div className="flex flex-1 items-center justify-center bg-white p-8 dark:bg-slate-950">
        <div className="w-full max-w-md space-y-8 duration-1000 animate-in fade-in slide-in-from-bottom-4">
          {mounted ? (
            <SignInForm branding={branding} />
          ) : (
            <div className="w-full space-y-8">
              <div className="mx-auto h-20 w-20 animate-pulse rounded-2xl bg-muted" />
              <div className="h-64 animate-pulse rounded-2xl bg-muted" />
            </div>
          )}
        </div>
      </div>

      {/* Left Side - Image/Branding */}
      <div className="relative hidden flex-1 bg-gradient-to-br from-blue-950 via-blue-900 to-blue-800 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 lg:flex">
        {branding?.loginBackgroundUrl ? (
          <img
            src={branding.loginBackgroundUrl}
            alt="background"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center p-12">
            <div className="max-w-lg space-y-8 text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-yellow-500/20 bg-yellow-500/10 px-4 py-2 text-sm text-yellow-300">
                <svg
                  className="h-4 w-4"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
                سامانه تخصصی مدیریت طلافروشی
              </div>
              <h2 className="text-5xl font-bold leading-tight text-white">
                {branding?.name ?? 'طلافروشی نیشابوری'}
              </h2>
              <p className="text-xl leading-relaxed text-blue-100">
                خرید و فروش آنلاین، پیگیری لحظه‌ای قیمت‌ها و مدیریت موجودی با
                امنیت بالا
              </p>
              <div className="grid grid-cols-3 gap-6 pt-8">
                <div className="text-center">
                  <div className="text-4xl font-bold text-yellow-400">24/7</div>
                  <div className="mt-2 text-sm text-blue-200">
                    پشتیبانی آنلاین
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-4xl font-bold text-yellow-400">100%</div>
                  <div className="mt-2 text-sm text-blue-200">امنیت تراکنش</div>
                </div>
                <div className="text-center">
                  <div className="text-4xl font-bold text-yellow-400">آنی</div>
                  <div className="mt-2 text-sm text-blue-200">قیمت لحظه‌ای</div>
                </div>
              </div>
            </div>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent"></div>
      </div>
    </main>
  )
}
