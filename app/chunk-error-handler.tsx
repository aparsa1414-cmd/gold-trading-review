'use client'

import { useEffect } from 'react'

/**
 * Global chunk loading error handler
 * Handles ChunkLoadError and retries loading failed chunks
 */
export function ChunkErrorHandler() {
  useEffect(() => {
    const handleChunkError = (event: ErrorEvent) => {
      // ✅ FIXED: Properly extract error information to prevent [object Event] error
      const error = event.error || event
      const errorMessage =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
            ? error
            : 'Unknown error'
      const errorName =
        error instanceof Error
          ? error.name
          : typeof error === 'object' && error !== null && 'name' in error
            ? String(error.name)
            : 'Error'

      // Check if it's a chunk loading error
      if (
        errorName === 'ChunkLoadError' ||
        // Webpack runtime can also crash with this TypeError when a stale runtime
        // references modules from a different build (often due to SW/HTTP cache).
        errorMessage?.includes("reading 'call'") ||
        errorMessage?.includes('reading \"call\"') ||
        errorMessage?.includes('Loading chunk') ||
        errorMessage?.includes('Failed to load resource') ||
        errorMessage?.includes('timeout') ||
        errorMessage?.includes('chunk')
      ) {
        console.warn('Chunk loading error detected, attempting recovery...', {
          name: errorName,
          message: errorMessage,
          stack: error instanceof Error ? error.stack : undefined
        })

        // ✅ FIXED: بهبود recovery logic برای timeout errors
        if (typeof window !== 'undefined') {
          // Unregister service worker first to prevent caching issues
          if (
            'serviceWorker' in navigator &&
            navigator.serviceWorker.controller
          ) {
            navigator.serviceWorker
              .getRegistrations()
              .then((registrations) => {
                registrations.forEach((registration) => {
                  registration.unregister().catch(() => {})
                })
              })
              .catch(() => {})
          }

          // Clear all caches
          if ('caches' in window) {
            caches
              .keys()
              .then((names) => {
                return Promise.all(
                  names.map((name) => {
                    if (
                      name.includes('nextjs') ||
                      name.includes('_next') ||
                      name.includes('workbox')
                    ) {
                      return caches.delete(name).catch(() => {})
                    }
                    return Promise.resolve()
                  })
                )
              })
              .catch(() => {})
          }

          // Clear localStorage cache
          try {
            const keys = Object.keys(localStorage)
            keys.forEach((key) => {
              if (
                key.includes('next') ||
                key.includes('chunk') ||
                key.includes('cache')
              ) {
                localStorage.removeItem(key)
              }
            })
          } catch (e) {
            // Ignore localStorage errors
          }

          // Clear sessionStorage
          try {
            sessionStorage.clear()
          } catch (e) {
            // Ignore sessionStorage errors
          }

          // Force reload with cache bypass
          setTimeout(() => {
            window.location.href =
              window.location.href.split('?')[0] + '?reload=' + Date.now()
          }, 1000)
        }
      }
    }

    // Handle unhandled errors
    window.addEventListener('error', handleChunkError)

    // Handle unhandled promise rejections (for dynamic imports)
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const error = event.reason
      const errorMessage = error?.message || String(error || '')
      const errorName = error?.name || 'Error'

      if (
        errorName === 'ChunkLoadError' ||
        errorMessage?.includes("reading 'call'") ||
        errorMessage?.includes('reading \"call\"') ||
        errorMessage?.includes('Loading chunk') ||
        errorMessage?.includes('Failed to load resource') ||
        errorMessage?.includes('timeout') ||
        errorMessage?.includes('chunk')
      ) {
        console.warn(
          'Chunk loading promise rejection, attempting recovery...',
          error
        )
        event.preventDefault()

        // ✅ FIXED: بهبود recovery logic
        if (typeof window !== 'undefined') {
          // Unregister service worker first
          if (
            'serviceWorker' in navigator &&
            navigator.serviceWorker.controller
          ) {
            navigator.serviceWorker
              .getRegistrations()
              .then((registrations) => {
                registrations.forEach((registration) => {
                  registration.unregister().catch(() => {})
                })
              })
              .catch(() => {})
          }

          // Clear all caches
          if ('caches' in window) {
            caches
              .keys()
              .then((names) => {
                return Promise.all(
                  names.map((name) => {
                    if (
                      name.includes('nextjs') ||
                      name.includes('_next') ||
                      name.includes('workbox')
                    ) {
                      return caches.delete(name).catch(() => {})
                    }
                    return Promise.resolve()
                  })
                )
              })
              .catch(() => {})
          }

          // Clear localStorage cache
          try {
            const keys = Object.keys(localStorage)
            keys.forEach((key) => {
              if (
                key.includes('next') ||
                key.includes('chunk') ||
                key.includes('cache')
              ) {
                localStorage.removeItem(key)
              }
            })
          } catch (e) {
            // Ignore localStorage errors
          }

          // Clear sessionStorage
          try {
            sessionStorage.clear()
          } catch (e) {
            // Ignore sessionStorage errors
          }

          // Force reload with cache bypass
          setTimeout(() => {
            window.location.href =
              window.location.href.split('?')[0] + '?reload=' + Date.now()
          }, 1000)
        }
      }
    }

    window.addEventListener('unhandledrejection', handleUnhandledRejection)

    return () => {
      window.removeEventListener('error', handleChunkError)
      window.removeEventListener('unhandledrejection', handleUnhandledRejection)
    }
  }, [])

  return null
}
