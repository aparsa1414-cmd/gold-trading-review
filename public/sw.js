// Service Worker for Gold Trading Platform
// Advanced caching strategies for maximum performance

// Version bump to force cache update after SW improvements
const CACHE_NAME = 'gold-trading-v1.0.2'
const STATIC_CACHE = 'gold-trading-static-v1.0.2'
const DYNAMIC_CACHE = 'gold-trading-dynamic-v1.0.2'
const API_CACHE = 'gold-trading-api-v1.0.2'

// Cache strategies
const CACHE_STRATEGIES = {
  // Static assets - Cache First
  STATIC: 'cache-first',
  // API responses - Network First with fallback
  API: 'network-first',
  // Images - Cache First with stale-while-revalidate
  IMAGES: 'stale-while-revalidate',
  // HTML pages - Network First
  HTML: 'network-first',
  // Critical resources - Cache First
  CRITICAL: 'cache-first'
}

// Cache patterns
const CACHE_PATTERNS = {
  static: [
    /\/_next\/static\//,
    /\/static\//,
    /\.(js|css|woff2?|png|jpg|jpeg|gif|svg|ico)$/
  ],
  api: [/\/api\//, /\/auth\//, /\/dashboard\//, /\/pricing\//],
  images: [/\.(png|jpg|jpeg|gif|svg|webp|avif)$/],
  html: [/\.html$/, /\/$/],
  critical: [
    /\/_next\/static\/css\//,
    /\/_next\/static\/chunks\/framework/,
    /\/_next\/static\/chunks\/main/
  ]
}

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => {
        // Only cache assets that definitely exist
        const assetsToCache = ['/manifest.json', '/offline.html']

        // Try to cache, but don't fail if some assets don't exist
        return Promise.allSettled(
          assetsToCache.map((url) =>
            fetch(url)
              .then((response) => {
                if (response.ok) {
                  return cache.put(url, response)
                }
              })
              .catch(() => {
                // Silently skip assets that don't exist
              })
          )
        ).then(() => {
          return self.skipWaiting()
        })
      })
      .catch((error) => {
        // Silently fail and continue
        return self.skipWaiting()
      })
  )
})

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (
              cacheName !== CACHE_NAME &&
              cacheName !== STATIC_CACHE &&
              cacheName !== DYNAMIC_CACHE &&
              cacheName !== API_CACHE
            ) {
              return caches.delete(cacheName)
            }
          })
        )
      })
      .then(() => {
        return self.clients.claim()
      })
  )
})

// Fetch event - implement caching strategies
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Skip non-GET requests
  if (request.method !== 'GET') return

  // Skip chrome-extension and other non-http requests
  if (!url.protocol.startsWith('http')) return

  // Skip cross-origin requests entirely (don't try to cache them)
  if (url.origin !== self.location.origin) return

  // ✅ CRITICAL: Never cache HTML navigations.
  // Caching HTML can serve stale app-shell that references old /_next chunk IDs,
  // causing webpack runtime errors like "Cannot read properties of undefined (reading 'call')".
  const accept = request.headers.get('accept') || ''
  const isHtmlNavigation = request.mode === 'navigate' || accept.includes('text/html')
  if (isHtmlNavigation) {
    event.respondWith(
      fetch(request).catch(async () => {
        const offlinePage = await caches.match('/offline.html').catch(() => null)
        return offlinePage || new Response('Offline', { status: 503 })
      })
    )
    return
  }

  // Skip Next.js internal routes that shouldn't be cached
  if (
    url.pathname.includes('/_next/') ||
    url.searchParams.has('_rsc') ||
    url.searchParams.has('_sip') ||
    url.pathname.includes('/about') ||
    url.pathname.includes('/terms') ||
    url.pathname.includes('/privacy') ||
    url.pathname.startsWith('/api/admin/settings') ||
    url.pathname.includes('/api/admin/')
  ) {
    return // Let browser handle these without Service Worker intervention
  }

  // Skip API routes that shouldn't be cached
  if (
    url.pathname.startsWith('/api/') &&
    (url.pathname.includes('/realtime/') ||
      url.pathname.includes('/auth/') ||
      url.pathname.includes('/push/') ||
      url.pathname.includes('/pending') ||
      url.searchParams.has('_t')) // Skip cache if timestamp parameter exists
  ) {
    return // Real-time and auth APIs shouldn't be cached
  }

  // Determine cache strategy based on URL pattern
  const strategy = getCacheStrategy(request.url)

  event.respondWith(
    handleRequest(request, strategy).catch((error) => {
      // Silently fail and return network response
      return fetch(request).catch(() => {
        // If even network fails, return a basic error response
        return new Response('Network error', { status: 503 })
      })
    })
  )
})

// Determine cache strategy based on URL
function getCacheStrategy(url) {
  if (CACHE_PATTERNS.critical.some((pattern) => pattern.test(url))) {
    return CACHE_STRATEGIES.CRITICAL
  }
  if (CACHE_PATTERNS.static.some((pattern) => pattern.test(url))) {
    return CACHE_STRATEGIES.STATIC
  }
  if (CACHE_PATTERNS.api.some((pattern) => pattern.test(url))) {
    return CACHE_STRATEGIES.API
  }
  if (CACHE_PATTERNS.images.some((pattern) => pattern.test(url))) {
    return CACHE_STRATEGIES.IMAGES
  }
  if (CACHE_PATTERNS.html.some((pattern) => pattern.test(url))) {
    return CACHE_STRATEGIES.HTML
  }

  return CACHE_STRATEGIES.API // Default strategy
}

// Handle request based on strategy
async function handleRequest(request, strategy) {
  const url = new URL(request.url)

  try {
    switch (strategy) {
      case CACHE_STRATEGIES.STATIC:
        return await cacheFirst(request, STATIC_CACHE)

      case CACHE_STRATEGIES.CRITICAL:
        return await cacheFirst(request, STATIC_CACHE)

      case CACHE_STRATEGIES.API:
        return await networkFirst(request, API_CACHE)

      case CACHE_STRATEGIES.IMAGES:
        return await staleWhileRevalidate(request, DYNAMIC_CACHE)

      case CACHE_STRATEGIES.HTML:
        return await networkFirst(request, DYNAMIC_CACHE)

      default:
        return await networkFirst(request, DYNAMIC_CACHE)
    }
  } catch (error) {
    // Silently handle errors - don't spam console
    // Return offline page for navigation requests
    if (request.mode === 'navigate') {
      const offlinePage = await caches.match('/offline.html').catch(() => null)
      if (offlinePage) return offlinePage
    }

    // Try to return cached version if available
    try {
      const cachedResponse = await caches.match(request)
      if (cachedResponse) {
        return cachedResponse
      }
    } catch (cacheError) {
      // Silently ignore cache errors
    }

    // Fallback to network request
    try {
      return await fetch(request)
    } catch (fetchError) {
      // Last resort: return a simple error response
      return new Response('Network error', {
        status: 503,
        statusText: 'Service Unavailable'
      })
    }
  }
}

// Cache First Strategy
async function cacheFirst(request, cacheName) {
  // Only cache same-origin requests
  try {
    const reqUrl = new URL(request.url)
    if (reqUrl.origin !== self.location.origin) {
      return fetch(request)
    }
  } catch {}
  try {
    const cachedResponse = await caches.match(request)

    if (cachedResponse) {
      return cachedResponse
    }
  } catch (cacheError) {
    // Silently ignore cache match errors
  }

  try {
    const networkResponse = await fetch(request)

    // Only cache if response is cacheable
    if (shouldCacheResponse(networkResponse, request)) {
      try {
        const cache = await caches.open(cacheName)
        // Clone response before caching
        const responseClone = networkResponse.clone()

        // Verify response is usable before caching
        if (responseClone.status !== 0 && responseClone.body !== null) {
          await cache.put(request, responseClone)
        }
      } catch (cacheError) {
        // Silently fail cache operations
      }
    }

    return networkResponse
  } catch (error) {
    // Return network error without throwing to avoid console spam
    return new Response('Network error', {
      status: 503,
      statusText: 'Service Unavailable'
    })
  }
}

// Network First Strategy
async function networkFirst(request, cacheName) {
  // Only cache same-origin requests
  try {
    const reqUrl = new URL(request.url)
    if (reqUrl.origin !== self.location.origin) {
      return fetch(request)
    }
  } catch {}
  try {
    const networkResponse = await fetch(request)

    // Only cache if response is cacheable
    if (shouldCacheResponse(networkResponse, request)) {
      try {
        const cache = await caches.open(cacheName)
        const responseClone = networkResponse.clone()

        // Verify response is usable before caching
        if (responseClone.status !== 0 && responseClone.body !== null) {
          await cache.put(request, responseClone)
        }
      } catch (cacheError) {
        // Silently fail - don't cache problematic responses
      }
    }

    return networkResponse
  } catch (error) {
    // Try to return cached version
    try {
      const cachedResponse = await caches.match(request)
      if (cachedResponse) {
        return cachedResponse
      }
    } catch {}
    // Return a controlled error response instead of throwing
    return new Response('Network error', {
      status: 503,
      statusText: 'Service Unavailable'
    })
  }
}

// Helper function to determine if response should be cached
function shouldCacheResponse(response, request) {
  // Only cache same-origin requests
  try {
    const reqUrl = new URL(request.url)
    if (reqUrl.origin !== self.location.origin) return false
  } catch {}

  // Don't cache if response is not OK
  if (!response.ok) return false

  // Don't cache opaque responses (CORS issues)
  if (response.type === 'opaque' || response.type === 'opaqueredirect')
    return false

  // Don't cache redirected responses
  if (response.redirected) return false

  // status 0 often indicates a network/CORS error for SW
  if (response.status === 0) return false

  // Don't cache error statuses
  if (response.status < 200 || response.status >= 300) return false

  // Don't cache 404s
  if (response.status === 404) return false

  // Don't cache responses without body
  if (!response.body) return false

  // Avoid caching navigation requests unless they are basic same-origin HTML
  if (request.mode === 'navigate' && response.type !== 'basic') return false

  // Don't cache no-store responses
  const cacheControl = response.headers.get('cache-control')
  if (cacheControl && cacheControl.includes('no-store')) return false

  return true
}

// Stale While Revalidate Strategy
async function staleWhileRevalidate(request, cacheName) {
  // Only cache same-origin requests
  try {
    const reqUrl = new URL(request.url)
    if (reqUrl.origin !== self.location.origin) {
      return fetch(request).catch(
        () => cachedResponse || new Response('Network error', { status: 503 })
      )
    }
  } catch {}
  let cachedResponse = null
  try {
    cachedResponse = await caches.match(request)
  } catch (cacheError) {
    // Silently ignore
  }

  const fetchPromise = fetch(request)
    .then((networkResponse) => {
      // Only cache if response is cacheable
      if (shouldCacheResponse(networkResponse, request)) {
        caches
          .open(cacheName)
          .then((c) => {
            const responseClone = networkResponse.clone()
            // Verify response is usable before caching
            if (responseClone.status !== 0 && responseClone.body !== null) {
              return c.put(request, responseClone).catch(() => {
                // Silently fail
              })
            }
            return Promise.resolve()
          })
          .catch(() => {
            // Silently fail
          })
      }
      return networkResponse
    })
    .catch(() => {
      // Network failed, return cached version if available
      return cachedResponse || new Response('Network error', { status: 503 })
    })

  return cachedResponse || fetchPromise
}

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync') {
    event.waitUntil(
      doBackgroundSync().catch(() => {
        // Silently fail background sync
      })
    )
  }
})

// Background sync implementation
async function doBackgroundSync() {
  try {
    // Get pending requests from IndexedDB
    const pendingRequests = await getPendingRequests()

    for (const request of pendingRequests) {
      try {
        const response = await fetch(request.url, {
          method: request.method,
          headers: request.headers,
          body: request.body
        })

        if (response.ok) {
          // Remove from pending requests
          await removePendingRequest(request.id)
        }
      } catch (error) {
        // Silently fail individual sync requests
      }
    }
  } catch (error) {
    // Silently fail background sync
  }
}

// Push notification handling
self.addEventListener('push', (event) => {
  try {
    let notificationData = {
      body: 'New notification',
      title: 'Gold Trading Platform'
    }

    if (event.data) {
      try {
        const data = event.data.json()
        notificationData = { ...notificationData, ...data }
      } catch {
        try {
          notificationData.body = event.data.text()
        } catch {
          // Use default
        }
      }
    }

    const options = {
      body: notificationData.body,
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-72x72.png',
      vibrate: [100, 50, 100],
      data: {
        dateOfArrival: Date.now(),
        primaryKey: 1
      },
      actions: [
        {
          action: 'explore',
          title: 'View Details',
          icon: '/icons/checkmark.png'
        },
        {
          action: 'close',
          title: 'Close',
          icon: '/icons/xmark.png'
        }
      ]
    }

    event.waitUntil(
      self.registration
        .showNotification(
          notificationData.title || 'Gold Trading Platform',
          options
        )
        .catch(() => {
          // Silently fail if notifications are blocked
        })
    )
  } catch (error) {
    // Silently fail push handling
  }
})

// Notification click handling
self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  if (event.action === 'explore') {
    event.waitUntil(
      clients.openWindow('/dashboard').catch(() => {
        // Silently fail if window can't be opened
      })
    )
  }
})

// Utility functions for IndexedDB operations
async function getPendingRequests() {
  // Implementation would depend on your IndexedDB setup
  return []
}

async function removePendingRequest(id) {
  // Implementation would depend on your IndexedDB setup
  // Silently remove pending request
}

// Performance monitoring
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'PERFORMANCE_METRICS') {
    // Store metrics for later analysis
    storePerformanceMetrics(event.data.metrics).catch(() => {
      // Silently fail metrics storage
    })
  }
})

async function storePerformanceMetrics(metrics) {
  try {
    const cache = await caches.open('performance-metrics')
    const response = new Response(JSON.stringify(metrics))
    await cache.put('/metrics', response).catch(() => {
      // Silently fail if metrics can't be stored
    })
  } catch (error) {
    // Silently fail - metrics are not critical
  }
}

// Cache cleanup - remove old entries (only run in production)
if (
  typeof self !== 'undefined' &&
  self.location &&
  !self.location.hostname.includes('localhost')
) {
  setInterval(
    async () => {
      try {
        const cacheNames = await caches.keys()

        for (const cacheName of cacheNames) {
          try {
            const cache = await caches.open(cacheName)
            const keys = await cache.keys()

            // Remove entries older than 7 days
            const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000

            for (const request of keys) {
              try {
                const response = await cache.match(request)
                if (response) {
                  const dateHeader = response.headers.get('date')

                  if (dateHeader) {
                    const responseDate = new Date(dateHeader).getTime()
                    if (responseDate < weekAgo) {
                      await cache.delete(request)
                    }
                  }
                }
              } catch (requestError) {
                // Silently skip problematic requests
              }
            }
          } catch (cacheError) {
            // Silently skip problematic caches
          }
        }
      } catch (error) {
        // Silently fail - don't spam console
      }
    },
    24 * 60 * 60 * 1000
  ) // Run daily
}
