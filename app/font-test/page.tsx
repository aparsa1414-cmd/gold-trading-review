'use client'

import { useEffect, useState } from 'react'

export default function FontTestPage() {
  const [fontStatus, setFontStatus] = useState<{
    vazirmatn: boolean
    fallback: boolean
    system: boolean
  }>({
    vazirmatn: false,
    fallback: false,
    system: false
  })

  useEffect(() => {
    const checkFonts = () => {
      if (typeof window === 'undefined') return

      // Check Vazirmatn
      const vazirmatnLoaded = document.fonts?.check('16px Vazirmatn') || false

      // Check if fallback class is applied
      const fallbackApplied = document.body.classList.contains('font-fallback')

      // Check system fonts
      const systemFonts = ['Tahoma', 'Arial', 'Helvetica', 'system-ui']
      const systemLoaded = systemFonts.some(
        (font) => document.fonts?.check(`16px ${font}`) || false
      )

      setFontStatus({
        vazirmatn: vazirmatnLoaded,
        fallback: fallbackApplied,
        system: systemLoaded
      })
    }

    // Check immediately
    checkFonts()

    // Check after fonts are loaded
    if (document.fonts) {
      document.fonts.ready.then(checkFonts)
    }

    // Check periodically
    const interval = setInterval(checkFonts, 1000)

    return () => clearInterval(interval)
  }, [])

  return (
    <div className="min-h-screen bg-gray-50 p-8 dark:bg-gray-900">
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-8 text-center text-3xl font-bold">
          Font Fallback Test
        </h1>

        <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div
            className={`rounded-lg border-2 p-6 ${
              fontStatus.vazirmatn
                ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20'
                : 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20'
            }`}
          >
            <h3 className="mb-2 text-lg font-semibold">Vazirmatn Font</h3>
            <p className="text-sm">
              Status: {fontStatus.vazirmatn ? '✅ Loaded' : '❌ Not Loaded'}
            </p>
          </div>

          <div
            className={`rounded-lg border-2 p-6 ${
              fontStatus.fallback
                ? 'border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-900/20'
                : 'border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800'
            }`}
          >
            <h3 className="mb-2 text-lg font-semibold">Fallback Mode</h3>
            <p className="text-sm">
              Status: {fontStatus.fallback ? '⚠️ Active' : '✅ Normal'}
            </p>
          </div>

          <div
            className={`rounded-lg border-2 p-6 ${
              fontStatus.system
                ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20'
                : 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20'
            }`}
          >
            <h3 className="mb-2 text-lg font-semibold">System Fonts</h3>
            <p className="text-sm">
              Status: {fontStatus.system ? '✅ Available' : '❌ Not Available'}
            </p>
          </div>
        </div>

        <div className="rounded-lg bg-white p-6 shadow-lg dark:bg-gray-800">
          <h2 className="mb-4 text-2xl font-bold">Font Test Samples</h2>

          <div className="space-y-4">
            <div>
              <h3 className="mb-2 text-lg font-semibold">
                Persian Text (فارسی)
              </h3>
              <p className="text-lg" style={{ fontFamily: 'var(--font-sans)' }}>
                این یک متن نمونه فارسی است که باید با فونت وزیرمتن نمایش داده
                شود.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold">English Text</h3>
              <p className="text-lg" style={{ fontFamily: 'var(--font-sans)' }}>
                This is a sample English text that should display with Vazirmatn
                font.
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold">Numbers (اعداد)</h3>
              <p className="text-lg" style={{ fontFamily: 'var(--font-sans)' }}>
                ۱۲۳۴۵۶۷۸۹۰ - 1234567890
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-lg font-semibold">Mixed Content</h3>
              <p className="text-lg" style={{ fontFamily: 'var(--font-sans)' }}>
                قیمت طلا: $1,850.50 - قیمت نقره: $22.30
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 rounded-lg bg-blue-50 p-6 dark:bg-blue-900/20">
          <h3 className="mb-2 text-lg font-semibold">Font Loading Strategy</h3>
          <ol className="list-inside list-decimal space-y-2 text-sm">
            <li>Try Google Fonts (primary)</li>
            <li>Try Google Fonts with Arabic subset</li>
            <li>Try Google Fonts with Persian text subset</li>
            <li>Use self-hosted fallback CSS</li>
            <li>Use CDN fallback</li>
            <li>Fall back to system fonts (Tahoma, Arial, etc.)</li>
          </ol>
        </div>
      </div>
    </div>
  )
}
