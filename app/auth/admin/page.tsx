'use client'
import { useEffect, useState, type FormEvent } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'

// âœ… Dynamically import client-only UI components (same pattern as customer SignInForm)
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
      <div className="h-12 w-full animate-pulse rounded-lg bg-gradient-to-l from-blue-400 to-blue-600" />
    )
  }
)

export default function AdminSignInPage() {
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{
    phone?: string
    password?: string
  }>({})
  const [branding, setBranding] = useState<{
    name: string
    logoUrl?: string
    headerLogoUrl?: string
    loginBackgroundUrl?: string
  } | null>(null)

  useEffect(() => {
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

  const validateForm = () => {
    const errors: { phone?: string; password?: string } = {}

    // Phone validation
    if (!phone.trim()) {
      errors.phone = 'Ø´Ù…Ø§Ø±Ù‡ ØªÙ„ÙÙ† Ø§Ù„Ø²Ø§Ù…ÛŒ Ø§Ø³Øª'
    } else if (!/^09\d{9}$/.test(phone.replace(/\s/g, ''))) {
      errors.phone = 'Ø´Ù…Ø§Ø±Ù‡ ØªÙ„ÙÙ† Ø¨Ø§ÛŒØ¯ 11 Ø±Ù‚Ù… Ùˆ Ø¨Ø§ 09 Ø´Ø±ÙˆØ¹ Ø´ÙˆØ¯'
    }

    // Password validation
    if (!password.trim()) {
      errors.password = 'Ø±Ù…Ø² Ø¹Ø¨ÙˆØ± Ø§Ù„Ø²Ø§Ù…ÛŒ Ø§Ø³Øª'
    } else if (password.length < 6) {
      errors.password = 'Ø±Ù…Ø² Ø¹Ø¨ÙˆØ± Ø¨Ø§ÛŒØ¯ Ø­Ø¯Ø§Ù‚Ù„ 6 Ú©Ø§Ø±Ø§Ú©ØªØ± Ø¨Ø§Ø´Ø¯'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    // Clear previous errors
    setError(null)
    setFieldErrors({})

    // Validate form
    if (!validateForm()) {
      return
    }

    setLoading(true)

    try {
      // âœ… FIXED: Use custom admin login endpoint instead of signIn
      // The admin-password provider is in a separate NextAuth instance
      const res = await fetch('/api/auth/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password })
      })

      const data = await res.json()

      if (res.ok && data.success) {
        // Redirect to admin panel on success
        window.location.href = '/admin'
        return
      }

      // Handle error response
      if (data.error) {
        setError(data.error)
      } else if (res.status === 401) {
        setError('Ø´Ù…Ø§Ø±Ù‡ ØªÙ„ÙÙ† ÛŒØ§ Ø±Ù…Ø² Ø¹Ø¨ÙˆØ± Ø§Ø´ØªØ¨Ø§Ù‡ Ø§Ø³Øª')
      } else if (res.status === 403) {
        setError('Ø­Ø³Ø§Ø¨ Ø¨Ù‡ Ø¯Ù„ÛŒÙ„ ØªÙ„Ø§Ø´â€ŒÙ‡Ø§ÛŒ Ù†Ø§Ù…ÙˆÙÙ‚ Ù‚ÙÙ„ Ø´Ø¯Ù‡ Ø§Ø³Øª')
      } else if (res.status === 429) {
        setError('ØªÙ„Ø§Ø´â€ŒÙ‡Ø§ÛŒ Ø²ÛŒØ§Ø¯ Ø¨Ø±Ø§ÛŒ ÙˆØ±ÙˆØ¯ - Ù„Ø·ÙØ§Ù‹ Ø¨Ø¹Ø¯Ø§Ù‹ Ø§Ù…ØªØ­Ø§Ù† Ú©Ù†ÛŒØ¯')
      } else {
        setError('ÙˆØ±ÙˆØ¯ Ù†Ø§Ù…ÙˆÙÙ‚ - Ù„Ø·ÙØ§Ù‹ Ø§Ø·Ù„Ø§Ø¹Ø§Øª Ø®ÙˆØ¯ Ø±Ø§ Ø¨Ø±Ø±Ø³ÛŒ Ú©Ù†ÛŒØ¯')
      }
    } catch (e: any) {
      console.error('âŒ Admin login error:', e)
      setError('Ø®Ø·Ø§ Ø¯Ø± Ø§ØªØµØ§Ù„ - Ù„Ø·ÙØ§Ù‹ Ø§ØªØµØ§Ù„ Ø§ÛŒÙ†ØªØ±Ù†Øª Ø®ÙˆØ¯ Ø±Ø§ Ø¨Ø±Ø±Ø³ÛŒ Ú©Ù†ÛŒØ¯')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen">
      {/* Right Side - Form */}
      <div className="flex flex-1 items-center justify-center bg-white p-8 dark:bg-slate-950">
        <div className="w-full max-w-md space-y-8 duration-1000 animate-in fade-in slide-in-from-bottom-4">
          {/* Logo & Title */}
          <div className="space-y-4 text-center">
            <Link href="/" className="inline-block">
              {branding?.logoUrl ? (
                <img
                  src={branding.logoUrl}
                  alt="Ù„ÙˆÚ¯Ùˆ"
                  className="mx-auto h-20 w-20 rounded-2xl object-cover shadow-lg ring-4 ring-blue-500/30 transition-transform hover:scale-105"
                />
              ) : (
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg">
                  <svg
                    className="h-10 w-10 text-white"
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
              )}
            </Link>
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                Ù¾Ù†Ù„ Ù…Ø¯ÛŒØ±ÛŒØª
              </h1>
              <p className="mt-2 text-base text-gray-600 dark:text-gray-400">
                {branding?.name ?? 'Ø³Ø§Ù…Ø§Ù†Ù‡ Ø·Ù„Ø§ÙØ±ÙˆØ´ÛŒ Ù†ÛŒØ´Ø§Ø¨ÙˆØ±ÛŒ'}
              </p>
            </div>
          </div>

          {/* Form */}
          <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-blue-100 p-2 dark:bg-blue-900/30">
                  <svg
                    className="h-5 w-5 text-blue-600 dark:text-blue-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                    />
                  </svg>
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                    ÙˆØ±ÙˆØ¯ Ø¨Ù‡ Ù¾Ù†Ù„ Ù…Ø¯ÛŒØ±ÛŒØª
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Ø¯Ø³ØªØ±Ø³ÛŒ Ù…Ø­Ø¯ÙˆØ¯ Ø¨Ù‡ Ù…Ø¯ÛŒØ±Ø§Ù† Ø³ÛŒØ³ØªÙ…
                  </p>
                </div>
              </div>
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

            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Ø´Ù…Ø§Ø±Ù‡ ØªÙ„ÙÙ†
                </label>
                <div className="relative">
                  <Input
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value)
                      if (fieldErrors.phone) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          phone: undefined
                        }))
                      }
                    }}
                    placeholder="PHONE_PLACEHOLDER"
                    className={`h-12 pr-10 text-lg ${fieldErrors.phone ? 'border-red-500 focus:border-red-500' : ''}`}
                    autoComplete="tel"
                    required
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
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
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
                  Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±
                </label>
                <div className="relative">
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          password: undefined
                        }))
                      }
                    }}
                    placeholder="Ø±Ù…Ø² Ø¹Ø¨ÙˆØ± Ù…Ø¯ÛŒØ±ÛŒØªÛŒ"
                    className={`h-12 pr-10 text-lg ${fieldErrors.password ? 'border-red-500 focus:border-red-500' : ''}`}
                    autoComplete="current-password"
                    required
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
                      d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1721 9z"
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

              <Button
                type="submit"
                disabled={loading || !phone || !password}
                className="h-12 w-full bg-gradient-to-l from-blue-500 to-blue-700 text-base font-semibold text-white hover:from-blue-600 hover:to-blue-800"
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
                    Ø¯Ø± Ø­Ø§Ù„ Ø¨Ø±Ø±Ø³ÛŒ...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    ÙˆØ±ÙˆØ¯ Ø¨Ù‡ Ù¾Ù†Ù„
                    <svg
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 19l-7-7 7-7"
                      />
                    </svg>
                  </span>
                )}
              </Button>
            </form>

            <div className="border-t border-gray-200 pt-4 dark:border-slate-700">
              <p className="flex items-center justify-center gap-1 text-center text-xs text-gray-500 dark:text-gray-500">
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
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                ØªÙ…Ø§Ù…ÛŒ ÙØ¹Ø§Ù„ÛŒØªâ€ŒÙ‡Ø§ÛŒ Ø§Ø¯Ù…ÛŒÙ† Ø«Ø¨Øª Ùˆ Ù†Ø¸Ø§Ø±Øª Ù…ÛŒâ€ŒØ´ÙˆØ¯
              </p>
            </div>
          </div>

          {/* Footer Links */}
          <div className="space-y-3 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-sm text-gray-600 transition-colors hover:text-primary dark:text-gray-400"
            >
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
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              Ø¨Ø§Ø²Ú¯Ø´Øª Ø¨Ù‡ ØµÙØ­Ù‡ Ø§ØµÙ„ÛŒ
            </Link>
            <div className="text-sm text-gray-500 dark:text-gray-500">
              Ù…Ø´ØªØ±ÛŒ Ù‡Ø³ØªÛŒØ¯ØŸ{' '}
              <Link
                href="/auth/signin"
                className="font-medium text-primary hover:underline"
              >
                Ø§Ø² Ø§ÛŒÙ†Ø¬Ø§ ÙˆØ§Ø±Ø¯ Ø´ÙˆÛŒØ¯
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Left Side - Image/Branding */}
      <div className="relative hidden flex-1 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 lg:flex">
        {branding?.loginBackgroundUrl ? (
          <img
            src={branding.loginBackgroundUrl}
            alt="background"
            className="absolute inset-0 h-full w-full object-cover opacity-60"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center p-12">
            <div className="max-w-lg space-y-8 text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-2 text-sm text-blue-300">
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
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
                Ù¾Ù†Ù„ Ù…Ø¯ÛŒØ±ÛŒØª Ø­Ø±ÙÙ‡â€ŒØ§ÛŒ
              </div>
              <h2 className="text-5xl font-bold leading-tight text-white">
                Ù…Ø¯ÛŒØ±ÛŒØª Ú©Ø§Ù…Ù„ Ø³Ø§Ù…Ø§Ù†Ù‡
              </h2>
              <p className="text-xl leading-relaxed text-slate-300">
                Ú©Ù†ØªØ±Ù„ ØªØ±Ø§Ú©Ù†Ø´â€ŒÙ‡Ø§ØŒ Ù…Ø¯ÛŒØ±ÛŒØª Ú©Ø§Ø±Ø¨Ø±Ø§Ù†ØŒ Ù†Ø¸Ø§Ø±Øª Ø¨Ø± Ù…Ø¹Ø§Ù…Ù„Ø§Øª Ùˆ ØªÙ†Ø¸ÛŒÙ…Ø§Øª
                Ù¾ÛŒØ´Ø±ÙØªÙ‡ Ø³ÛŒØ³ØªÙ…
              </p>
              <div className="grid grid-cols-2 gap-6 pt-8">
                <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center backdrop-blur-sm">
                  <svg
                    className="mx-auto mb-3 h-8 w-8 text-blue-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                    />
                  </svg>
                  <div className="text-sm text-slate-300">Ú¯Ø²Ø§Ø±Ø´â€ŒÙ‡Ø§ÛŒ ØªØ­Ù„ÛŒÙ„ÛŒ</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center backdrop-blur-sm">
                  <svg
                    className="mx-auto mb-3 h-8 w-8 text-green-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <div className="text-sm text-slate-300">Ù…Ø¯ÛŒØ±ÛŒØª Ù…Ø§Ù„ÛŒ</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center backdrop-blur-sm">
                  <svg
                    className="mx-auto mb-3 h-8 w-8 text-purple-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                    />
                  </svg>
                  <div className="text-sm text-slate-300">Ù…Ø¯ÛŒØ±ÛŒØª Ú©Ø§Ø±Ø¨Ø±Ø§Ù†</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center backdrop-blur-sm">
                  <svg
                    className="mx-auto mb-3 h-8 w-8 text-red-400"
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
                  <div className="text-sm text-slate-300">Ø§Ù…Ù†ÛŒØª Ù¾ÛŒØ´Ø±ÙØªÙ‡</div>
                </div>
              </div>
            </div>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent"></div>
      </div>
    </main>
  )
}

