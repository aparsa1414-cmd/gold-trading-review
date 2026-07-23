'use client'

import Link from 'next/link'
import { useEffect, useState, useMemo } from 'react'

export default function HomePage() {
  const [activeFeature, setActiveFeature] = useState(0)

  // ✅ FIXED: حذف mounted state برای نمایش فوری hero section
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveFeature((prev) => (prev + 1) % 6)
    }, 3000)
    return () => clearInterval(interval)
  }, [])

  // ✅ FIXED: Memoize features برای جلوگیری از re-render
  const features = useMemo(
    () => [
      {
        icon: (
          <svg
            className="h-7 w-7 text-white"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
            />
          </svg>
        ),
        title: 'قیمت لحظه‌ای طلا',
        description:
          'دریافت آنی قیمت طلای 18 و 24 عیار، سکه و اونس جهانی با نمودارهای تحلیلی',
        color: 'from-blue-500 to-blue-600',
        bgColor: 'from-blue-50 to-blue-100',
        borderColor: 'border-blue-200'
      },
      {
        icon: (
          <svg
            className="h-7 w-7 text-white"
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
        ),
        title: 'خرید و فروش آنلاین',
        description:
          'انجام معاملات خرید و فروش طلا به صورت آنلاین با قیمت‌گذاری شفاف و دقیق',
        color: 'from-yellow-500 to-yellow-600',
        bgColor: 'from-yellow-50 to-yellow-100',
        borderColor: 'border-yellow-200'
      },
      {
        icon: (
          <svg
            className="h-7 w-7 text-white"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
        ),
        title: 'مدیریت تراکنش‌ها',
        description:
          'ثبت، پیگیری و گزارش‌گیری کامل از تمامی معاملات با قابلیت صدور فاکتور',
        color: 'from-green-500 to-green-600',
        bgColor: 'from-green-50 to-green-100',
        borderColor: 'border-green-200'
      },
      {
        icon: (
          <svg
            className="h-7 w-7 text-white"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
            />
          </svg>
        ),
        title: 'کیف پول دیجیتال',
        description:
          'مدیریت موجودی، واریز و برداشت وجه با امنیت کامل و تایید دو مرحله‌ای',
        color: 'from-purple-500 to-purple-600',
        bgColor: 'from-purple-50 to-purple-100',
        borderColor: 'border-purple-200'
      },
      {
        icon: (
          <svg
            className="h-7 w-7 text-white"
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
        ),
        title: 'گزارش‌های تحلیلی',
        description:
          'داشبورد حرفه‌ای با نمودارها و آمار دقیق از عملکرد و سود و زیان',
        color: 'from-red-500 to-red-600',
        bgColor: 'from-red-50 to-red-100',
        borderColor: 'border-red-200'
      },
      {
        icon: (
          <svg
            className="h-7 w-7 text-white"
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
        ),
        title: 'امنیت چندلایه',
        description:
          'احراز هویت دو مرحله‌ای، رمزنگاری اطلاعات و پشتیبان‌گیری خودکار',
        color: 'from-indigo-500 to-indigo-600',
        bgColor: 'from-indigo-50 to-indigo-100',
        borderColor: 'border-indigo-200'
      }
    ],
    []
  )

  const steps = useMemo(
    () => [
      {
        number: '01',
        title: 'ثبت‌نام و احراز هویت',
        description: 'ثبت‌نام سریع با شماره موبایل و احراز هویت امن'
      },
      {
        number: '02',
        title: 'واریز وجه',
        description: 'واریز وجه به کیف پول دیجیتال از طریق روش‌های مختلف'
      },
      {
        number: '03',
        title: 'خرید و فروش',
        description: 'خرید و فروش طلا با قیمت‌های لحظه‌ای و شفاف'
      },
      {
        number: '04',
        title: 'مدیریت و گزارش',
        description: 'پیگیری معاملات و دریافت گزارش‌های تحلیلی'
      }
    ],
    []
  )

  const stats = useMemo(
    () => [
      { value: '24/7', label: 'دسترسی آنلاین', icon: '🕐' },
      { value: '100%', label: 'امنیت تراکنش', icon: '🔒' },
      { value: 'آنی', label: 'به‌روزرسانی قیمت', icon: '⚡' },
      { value: '0%', label: 'کارمزد معاملات', icon: '💰' }
    ],
    []
  )

  return (
    <main className="min-h-screen overflow-x-hidden">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-blue-950 via-blue-900 to-blue-800 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800">
        {/* Animated Background Pattern */}
        <div className="absolute inset-0 opacity-10">
          <div
            className="absolute inset-0 animate-pulse"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.15) 1px, transparent 0)',
              backgroundSize: '40px 40px'
            }}
          ></div>
        </div>

        {/* Floating Gold Elements - ✅ FIXED: ساده‌تر برای عملکرد بهتر */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute left-10 top-20 h-20 w-20 animate-pulse rounded-full bg-yellow-400/20 blur-xl"
            style={{ animationDuration: '3s' }}
          ></div>
          <div
            className="absolute right-20 top-40 h-32 w-32 animate-pulse rounded-full bg-yellow-300/10 blur-2xl"
            style={{ animationDuration: '4s', animationDelay: '1s' }}
          ></div>
          <div
            className="absolute bottom-20 left-1/4 h-24 w-24 animate-pulse rounded-full bg-yellow-500/15 blur-xl"
            style={{ animationDuration: '5s', animationDelay: '2s' }}
          ></div>
        </div>

        <div className="container relative z-10 px-4 py-20 md:py-32">
          <div className="mx-auto max-w-4xl space-y-8 text-center opacity-100">
            {/* Badge */}
            <div className="animate-fade-in inline-flex items-center gap-2 rounded-full border border-yellow-500/20 bg-yellow-500/10 px-4 py-2 text-sm text-yellow-300 backdrop-blur-sm">
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                  clipRule="evenodd"
                />
              </svg>
              سامانه اختصاصی - فقط برای کاربران مجاز
            </div>

            {/* Main Heading */}
            <h1 className="animate-fade-in-up text-4xl font-bold leading-tight text-white md:text-6xl lg:text-7xl">
              طلافروشی نیشابوری
              <span className="animate-gradient mt-2 block bg-gradient-to-l from-yellow-300 via-yellow-400 to-yellow-500 bg-clip-text text-transparent">
                مدیریت هوشمند معاملات طلا
              </span>
            </h1>

            {/* Description */}
            <p
              className="animate-fade-in-up mx-auto max-w-2xl text-xl leading-relaxed text-blue-100 md:text-2xl"
              style={{ animationDelay: '0.2s' }}
            >
              سامانه اختصاصی خرید و فروش طلا برای کاربران مجاز. پیگیری لحظه‌ای
              قیمت‌ها، مدیریت موجودی و تسویه‌حساب آسان با امنیت بالا
            </p>

            {/* CTA Buttons */}
            <div
              className="animate-fade-in-up flex flex-col items-center justify-center gap-4 pt-4 sm:flex-row"
              style={{ animationDelay: '0.4s' }}
            >
              <Link
                href="/auth/signin"
                className="group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-l from-yellow-400 to-yellow-500 px-8 py-4 text-lg font-bold text-blue-950 shadow-xl transition-all duration-300 hover:scale-105 hover:shadow-2xl sm:w-auto"
              >
                <span className="absolute inset-0 bg-gradient-to-l from-yellow-500 to-yellow-600 opacity-0 transition-opacity group-hover:opacity-100"></span>
                <span className="relative flex items-center gap-2">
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
                      d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
                    />
                  </svg>
                  ورود به سامانه
                </span>
              </Link>
            </div>

            {/* Stats */}
            <div
              className="animate-fade-in-up mx-auto grid max-w-3xl grid-cols-2 gap-4 pt-8 md:grid-cols-4 md:gap-8"
              style={{ animationDelay: '0.6s' }}
            >
              {stats.map((stat, index) => (
                <div key={index} className="group text-center">
                  <div className="mb-2 text-2xl">{stat.icon}</div>
                  <div className="text-2xl font-bold text-yellow-400 transition-transform group-hover:scale-110 md:text-3xl">
                    {stat.value}
                  </div>
                  <div className="mt-1 text-xs text-blue-200 md:text-sm">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Wave Divider */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg
            className="h-12 w-full text-white dark:text-slate-950 md:h-20"
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            fill="currentColor"
          >
            <path d="M321.39,56.44c58-10.79,114.16-30.13,172-41.86,82.39-16.72,168.19-17.73,250.45-.39C823.78,31,906.67,72,985.66,92.83c70.05,18.48,146.53,26.09,214.34,3V0H0V27.35A600.21,600.21,0,0,0,321.39,56.44Z"></path>
          </svg>
        </div>
      </section>

      {/* Features Section */}
      <section
        id="features"
        className="relative bg-white py-16 dark:bg-slate-950 md:py-24"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-blue-50/50 to-transparent dark:from-slate-900/50"></div>
        <div className="container relative z-10 px-4">
          <div className="mb-12 space-y-4 text-center md:mb-16">
            <div className="mb-4 inline-block rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
              امکانات سامانه
            </div>
            <h2 className="heading-primary text-3xl font-bold dark:text-white md:text-5xl">
              همه چیز در یک پلتفرم
            </h2>
            <p className="mx-auto max-w-2xl text-lg text-gray-600 dark:text-gray-400">
              تمامی ابزارهای لازم برای مدیریت حرفه‌ای معاملات طلا در یک پلتفرم
              یکپارچه
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 md:gap-8 lg:grid-cols-3">
            {features.map((feature, index) => (
              <div
                key={index}
                className={`group rounded-2xl bg-gradient-to-br p-6 md:p-8 ${feature.bgColor} border dark:from-slate-800 dark:to-slate-900 ${feature.borderColor} cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-2xl dark:border-slate-700 ${
                  activeFeature === index
                    ? 'scale-105 ring-2 ring-yellow-400 ring-offset-2'
                    : ''
                }`}
                onMouseEnter={() => setActiveFeature(index)}
              >
                <div
                  className={`h-14 w-14 rounded-xl bg-gradient-to-br ${feature.color} mb-4 flex items-center justify-center transition-all duration-300 group-hover:rotate-3 group-hover:scale-110`}
                >
                  {feature.icon}
                </div>
                <h3 className="mb-3 text-xl font-bold text-gray-900 dark:text-white">
                  {feature.title}
                </h3>
                <p className="leading-relaxed text-gray-700 dark:text-gray-300">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="bg-gradient-to-br from-slate-50 to-blue-50 py-16 dark:from-slate-900 dark:to-slate-800 md:py-24">
        <div className="container px-4">
          <div className="mb-12 space-y-4 text-center md:mb-16">
            <div className="mb-4 inline-block rounded-full bg-yellow-100 px-4 py-2 text-sm font-semibold text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400">
              نحوه استفاده
            </div>
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white md:text-5xl">
              شروع کار در 4 مرحله ساده
            </h2>
            <p className="mx-auto max-w-2xl text-lg text-gray-600 dark:text-gray-400">
              با داشتن دسترسی، می‌توانید از تمام امکانات سامانه استفاده کنید
            </p>
          </div>

          <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-2 md:gap-8 lg:grid-cols-4">
            {[
              {
                number: '01',
                title: 'ورود به سامانه',
                description:
                  'با استفاده از نام کاربری و رمز عبور خود وارد سامانه شوید'
              },
              {
                number: '02',
                title: 'واریز وجه',
                description:
                  'واریز وجه به کیف پول دیجیتال از طریق روش‌های مختلف'
              },
              {
                number: '03',
                title: 'خرید و فروش',
                description: 'خرید و فروش طلا با قیمت‌های لحظه‌ای و شفاف'
              },
              {
                number: '04',
                title: 'مدیریت و گزارش',
                description: 'پیگیری معاملات و دریافت گزارش‌های تحلیلی'
              }
            ].map((step, index) => (
              <div key={index} className="group relative">
                <div className="absolute -right-4 -top-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-yellow-400 to-yellow-500 text-2xl font-bold text-blue-950 shadow-lg transition-transform group-hover:scale-110">
                  {step.number}
                </div>
                <div className="h-full rounded-2xl border-2 border-gray-200 bg-white p-6 pt-12 transition-all duration-300 hover:border-yellow-400 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-yellow-500 md:p-8">
                  <h3 className="mb-3 text-xl font-bold text-gray-900 dark:text-white">
                    {step.title}
                  </h3>
                  <p className="leading-relaxed text-gray-600 dark:text-gray-400">
                    {step.description}
                  </p>
                </div>
                {index < 3 && (
                  <div className="absolute -right-4 top-1/2 hidden h-0.5 w-8 bg-gradient-to-r from-yellow-400 to-transparent lg:block"></div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="bg-white py-16 dark:bg-slate-950 md:py-24">
        <div className="container px-4">
          <div className="mb-12 space-y-4 text-center md:mb-16">
            <div className="mb-4 inline-block rounded-full bg-green-100 px-4 py-2 text-sm font-semibold text-green-600 dark:bg-green-900/30 dark:text-green-400">
              نظرات کاربران
            </div>
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white md:text-5xl">
              تجربه کاربران ما
            </h2>
          </div>

            <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3 md:gap-8">
              {[
              {
                name: 'احمد محمدی',
                role: 'طلافروش',
                comment:
                  'سامانه بسیار کاربردی و سریع است. قیمت‌ها همیشه به‌روز هستند و معاملات خیلی راحت انجام می‌شود.',
                rating: 5
              },
              {
                name: 'فاطمه احمدی',
                role: 'سرمایه‌گذار',
                comment:
                  'داشبورد عالی و گزارش‌های دقیق. می‌تونم تمام معاملاتم رو به راحتی مدیریت کنم.',
                rating: 5
              },
              {
                name: 'محمد رضایی',
                role: 'مشتری',
                comment:
                  'امنیت بالا و رابط کاربری ساده. بهترین تجربه خرید و فروش طلا رو داشتم.',
                rating: 5
              }
            ].map((testimonial, index) => (
              <div
                key={index}
                className="rounded-2xl border border-gray-200 bg-gradient-to-br from-gray-50 to-gray-100 p-6 transition-all duration-300 hover:shadow-xl dark:border-slate-700 dark:from-slate-800 dark:to-slate-900 md:p-8"
              >
                <div className="mb-4 flex gap-1">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <svg
                      key={i}
                      className="h-5 w-5 text-yellow-400"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>
                  <p className="mb-6 leading-relaxed text-gray-700 dark:text-gray-300">
                    {'\u201C'}
                    {testimonial.comment}
                    {'\u201D'}
                  </p>
                <div>
                  <div className="font-bold text-gray-900 dark:text-white">
                    {testimonial.name}
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    {testimonial.role}
                  </div>
                </div>
              </div>
              ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-yellow-500 via-yellow-600 to-yellow-700 py-16 md:py-20">
        <div className="absolute inset-0 opacity-10">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(circle at 2px 2px, white 1px, transparent 0)',
              backgroundSize: '30px 30px'
            }}
          ></div>
        </div>

        <div className="container relative z-10 px-4">
          <div className="mx-auto max-w-3xl space-y-6 text-center">
            <h2 className="text-3xl font-bold text-blue-950 md:text-4xl">
              آماده شروع معاملات هستید؟
            </h2>
            <p className="text-lg text-blue-900 md:text-xl">
              اگر دسترسی دارید، وارد سامانه شوید و از امکانات معاملات آنلاین
              بهره‌مند شوید
            </p>
            <div className="flex flex-col items-center justify-center gap-4 pt-4 sm:flex-row">
              <Link
                href="/auth/signin"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-950 px-8 py-4 text-lg font-bold text-white shadow-xl transition-all duration-300 hover:scale-105 hover:bg-blue-900 hover:shadow-2xl sm:w-auto"
              >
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
                    d="M9 5l7 7-7 7"
                  />
                </svg>
                شروع معاملات
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 py-12 text-slate-300">
        <div className="container px-4">
          <div className="mb-8 grid gap-8 md:grid-cols-3">
            <div>
              <h3 className="mb-4 text-xl font-bold text-white">
                طلافروشی نیشابوری
              </h3>
              <p className="mb-4 leading-relaxed text-slate-400">
                سامانه اختصاصی خرید و فروش طلا برای کاربران مجاز. امنیت بالا و
                خدمات حرفه‌ای
              </p>
              <div className="flex gap-4">
                <a
                  href="#"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 transition-colors hover:bg-yellow-500 hover:text-slate-900"
                >
                  <svg
                    className="h-5 w-5"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                </a>
                <a
                  href="#"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 transition-colors hover:bg-yellow-500 hover:text-slate-900"
                >
                  <svg
                    className="h-5 w-5"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z" />
                  </svg>
                </a>
                <a
                  href="#"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 transition-colors hover:bg-yellow-500 hover:text-slate-900"
                >
                  <svg
                    className="h-5 w-5"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12s.015 3.667.072 4.947c.06 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.06-1.28.072-1.687.072-4.947s-.015-3.667-.072-4.947c-.06-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.421 2.227-.224.562-.479.96-.899 1.382-.419.419-.824.679-1.38.896-.42.164-1.065.36-2.235.413-1.274.057-1.649.07-4.859.07-3.211 0-3.586-.015-4.859-.074-1.171-.061-1.816-.256-2.236-.421-.569-.224-.96-.479-1.379-.899-.421-.419-.69-.824-.9-1.38-.165-.42-.359-1.065-.42-2.235-.045-1.26-.061-1.649-.061-4.844 0-3.196.016-3.586.061-4.861.061-1.17.255-1.814.42-2.234.21-.57.479-.96.9-1.381.419-.419.81-.689 1.379-.898.42-.166 1.051-.361 2.221-.421 1.275-.045 1.65-.06 4.859-.06l.045.03zm0 3.678c-3.405 0-6.162 2.76-6.162 6.162 0 3.405 2.76 6.162 6.162 6.162 3.405 0 6.162-2.76 6.162-6.162 0-3.405-2.76-6.162-6.162-6.162zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm7.846-10.405c0 .795-.646 1.44-1.44 1.44-.795 0-1.44-.646-1.44-1.44 0-.794.646-1.439 1.44-1.439.793-.001 1.44.645 1.44 1.439z" />
                  </svg>
                </a>
              </div>
            </div>
            <div>
              <h4 className="mb-4 text-lg font-semibold text-white">
                دسترسی سریع
              </h4>
              <ul className="space-y-2">
                <li>
                  <Link
                    href="/auth/signin"
                    className="transition-colors hover:text-yellow-400"
                  >
                    ورود به سامانه
                  </Link>
                </li>
                <li>
                  <Link
                    href="#features"
                    className="transition-colors hover:text-yellow-400"
                  >
                    امکانات
                  </Link>
                </li>
                <li>
                  <a
                    href="#how-it-works"
                    className="transition-colors hover:text-yellow-400"
                  >
                    نحوه کار
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 text-lg font-semibold text-white">
                پشتیبانی
              </h4>
              <ul className="space-y-2">
                <li className="flex items-center gap-2">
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
                      d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                    />
                  </svg>
                  پشتیبانی 24/7
                </li>
                <li className="flex items-center gap-2">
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
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                    />
                  </svg>
                  تراکنش امن
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-slate-800 pt-8 text-center text-slate-500">
            <p>© 1403 طلافروشی نیشابوری. تمامی حقوق محفوظ است.</p>
          </div>
        </div>
      </footer>
    </main>
  )
}
