'use client'
import * as React from 'react'

function InstallPrompt() {
  const [deferred, setDeferred] = React.useState<any>(null)
  const [visible, setVisible] = React.useState(false)

  React.useEffect(() => {
    const onBeforeInstall = (e: any) => {
      // Store the event for later use
      e.preventDefault()
      setDeferred(e)
      setVisible(true)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    return () =>
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
  }, [])

  if (!visible) return null
  return (
    <div className="fixed inset-x-0 bottom-16 z-50 mx-auto w-full max-w-md rounded-lg border border-amber-300/60 bg-white/95 p-3 shadow-lg backdrop-blur dark:border-amber-500/40 dark:bg-[#0b1f3f]/80">
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-medium text-amber-700 dark:text-amber-300">
          نصب نسخه اپلیکیشن روی دستگاه شما
        </div>
        <div className="flex gap-2">
          <button
            className="text-xs text-muted-foreground hover:text-amber-700 dark:text-amber-300 dark:hover:text-amber-200"
            onClick={() => setVisible(false)}
          >
            بعداً
          </button>
          <button
            className="rounded-md bg-amber-600 px-3 py-1 text-xs text-white ring-1 ring-amber-400/40 hover:bg-amber-500 dark:bg-amber-500 dark:hover:bg-amber-400"
            onClick={async () => {
              try {
                if (deferred?.prompt) {
                  await deferred.prompt()
                  // Clear the deferred prompt after showing
                  setDeferred(null)
                  setVisible(false)
                }
              } catch (error) {
                console.warn('Install prompt error:', error)
                setVisible(false)
              }
            }}
          >
            نصب
          </button>
        </div>
      </div>
    </div>
  )
}

export default InstallPrompt
