'use client'
import * as React from 'react'

// ✅ FIXED: Global singleton using globalThis to survive Fast Refresh and Hot Reload
const globalObj = globalThis as any

const globalEventSources =
  globalObj.__GLOBAL_SSE_SOURCES__ ??
  (globalObj.__GLOBAL_SSE_SOURCES__ = new Map<
    string,
    {
      eventSource: EventSource
      listeners: Set<(data: any) => void>
      errorListeners: Set<(error: string) => void>
      openListeners: Set<() => void>
      connectionId: string
      reconnectAttempts: number
      lastReconnectTime: number
      reconnectLock: boolean
      reconnectTimeout: ReturnType<typeof setTimeout> | null
      closeTimeout: ReturnType<typeof setTimeout> | null
    }
  >())

// ✅ FIXED: Cleanup function to remove dead connections
function cleanupDeadConnection(url: string) {
  const connection = globalEventSources.get(url)
  if (!connection) return

  const { eventSource } = connection

  // Check if EventSource is closed or errored
  if (eventSource.readyState === EventSource.CLOSED) {
    try {
      eventSource.close()
    } catch (e) {
      // Ignore errors when closing
    }
    globalEventSources.delete(url)
  }
}

export function useEventSource<T = any>(
  url: string,
  options?: {
    enabled?: boolean
    sessionStatus?: 'authenticated' | 'unauthenticated' | 'loading'
    sessionUserId?: string | null
  }
) {
  const [data, setData] = React.useState<T | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState(false)

  // ✅ FIXED: Force re-render for real reconnect
  const [, forceUpdate] = React.useState(0)
  const forceUpdateRef = React.useRef(forceUpdate)

  // ✅ FIXED: Use refs to track component state without causing re-renders
  const isMountedRef = React.useRef(true)
  const listenerRef = React.useRef<(data: any) => void>()
  const errorListenerRef = React.useRef<(error: string) => void>()
  const openListenerRef = React.useRef<() => void>()

  // ✅ FIXED: Update forceUpdate ref when it changes
  React.useEffect(() => {
    forceUpdateRef.current = forceUpdate
  }, [forceUpdate])

  const enabled = options?.enabled !== false
  const sessionStatus = options?.sessionStatus
  const sessionUserId = options?.sessionUserId

  // ✅ CRITICAL: Only connect when session is authenticated and user ID exists
  const shouldConnect =
    enabled &&
    sessionStatus === 'authenticated' &&
    sessionUserId &&
    typeof sessionUserId === 'string' &&
    sessionUserId.trim() !== ''

  React.useEffect(() => {
    isMountedRef.current = true

    return () => {
      isMountedRef.current = false
    }
  }, [])

  React.useEffect(() => {
    // ✅ CRITICAL: Enforce global rule - NO exceptions
    if (sessionStatus !== 'authenticated') {
      // Clean up this component's listeners
      const connection = globalEventSources.get(url)
      if (connection) {
        if (listenerRef.current) {
          connection.listeners.delete(listenerRef.current)
        }
        if (errorListenerRef.current) {
          connection.errorListeners.delete(errorListenerRef.current)
        }
        if (openListenerRef.current) {
          connection.openListeners.delete(openListenerRef.current)
        }

        // If no listeners remain, close the connection
        if (
          connection.listeners.size === 0 &&
          connection.errorListeners.size === 0 &&
          connection.openListeners.size === 0
        ) {
          try {
            connection.eventSource.close()
          } catch (e) {
            // Ignore
          }
          globalEventSources.delete(url)
        }
      }

      setOpen(false)
      setData(null)
      setError(null)
      return
    }

    if (
      !sessionUserId ||
      typeof sessionUserId !== 'string' ||
      sessionUserId.trim() === ''
    ) {
      // Clean up this component's listeners
      const connection = globalEventSources.get(url)
      if (connection) {
        if (listenerRef.current) {
          connection.listeners.delete(listenerRef.current)
        }
        if (errorListenerRef.current) {
          connection.errorListeners.delete(errorListenerRef.current)
        }
        if (openListenerRef.current) {
          connection.openListeners.delete(openListenerRef.current)
        }

        // If no listeners remain, close the connection
        if (
          connection.listeners.size === 0 &&
          connection.errorListeners.size === 0 &&
          connection.openListeners.size === 0
        ) {
          try {
            connection.eventSource.close()
          } catch (e) {
            // Ignore
          }
          globalEventSources.delete(url)
        }
      }

      setOpen(false)
      setData(null)
      setError(null)
      return
    }

    // ✅ CRITICAL: Do NOT connect during loading or when unauthenticated
    if (!shouldConnect) {
      // Clean up this component's listeners
      const connection = globalEventSources.get(url)
      if (connection) {
        if (listenerRef.current) {
          connection.listeners.delete(listenerRef.current)
        }
        if (errorListenerRef.current) {
          connection.errorListeners.delete(errorListenerRef.current)
        }
        if (openListenerRef.current) {
          connection.openListeners.delete(openListenerRef.current)
        }

        // If no listeners remain, close the connection
        if (
          connection.listeners.size === 0 &&
          connection.errorListeners.size === 0 &&
          connection.openListeners.size === 0
        ) {
          try {
            connection.eventSource.close()
          } catch (e) {
            // Ignore
          }
          globalEventSources.delete(url)
        }
      }

      setOpen(false)
      setData(null)
      setError(null)
      return
    }

    // ✅ FIXED: Check for reconnect flag and trigger re-render if needed
    const reconnectFlag = globalObj.__SSE_RECONNECT_FLAG__ || {}
    if (reconnectFlag[url]) {
      // Clear the flag and force re-render to trigger reconnect
      delete reconnectFlag[url]
      globalObj.__SSE_RECONNECT_FLAG__ = reconnectFlag
      forceUpdate((n) => n + 1)
      return // Let the re-render handle the connection
    }

    // ✅ FIXED: Create or reuse singleton EventSource
    let connection = globalEventSources.get(url)

    // ✅ FIXED: Check if existing connection is still alive
    if (connection) {
      if (connection.eventSource.readyState === EventSource.CLOSED) {
        // Connection is dead, remove it
        try {
          connection.eventSource.close()
        } catch (e) {
          // Ignore
        }
        globalEventSources.delete(url)
        connection = undefined
      }
    }

    // ✅ FIXED: Create new connection only if none exists or existing is dead
    if (!connection) {
      const connectionId = Math.random().toString(36).slice(2, 8)

      const eventSource = new EventSource(url)

      connection = {
        eventSource,
        listeners: new Set(),
        errorListeners: new Set(),
        openListeners: new Set(),
        connectionId,
        reconnectAttempts: 0,
        lastReconnectTime: Date.now(),
        reconnectLock: false,
        reconnectTimeout: null,
        closeTimeout: null
      }

      globalEventSources.set(url, connection)

      // ✅ FIXED: Setup event handlers once per EventSource
      eventSource.onopen = () => {
        connection!.reconnectAttempts = 0 // Reset on successful connection
        connection!.lastReconnectTime = Date.now()
        // ✅ FIXED: Release reconnect lock on successful connection
        connection!.reconnectLock = false

        // Notify all open listeners
        connection!.openListeners.forEach((listener: () => void) => {
          try {
            listener()
          } catch (e) {
            console.error('[useEventSource] Error in open listener:', e)
          }
        })
      }

      eventSource.onerror = () => {
        const readyState = eventSource.readyState

        if (readyState === EventSource.CLOSED) {
          // Connection closed, notify error listeners
          connection!.errorListeners.forEach(
            (listener: (error: string) => void) => {
              try {
                listener('خطا در ارتباط زنده')
              } catch (e) {
                console.error('[useEventSource] Error in error listener:', e)
              }
            }
          )

          // ✅ FIXED: Exponential backoff reconnect (max 30 seconds)
          const now = Date.now()
          const timeSinceLastReconnect = now - connection!.lastReconnectTime
          const delay = Math.min(
            1000 * Math.pow(2, connection!.reconnectAttempts),
            30000
          )

          // Only reconnect if enough time has passed and still should connect
          if (timeSinceLastReconnect >= delay) {
            // ✅ FIXED: Check reconnect lock to prevent race condition
            if (connection!.reconnectLock) {
              return // Reconnect already in progress, skip
            }

            connection!.reconnectAttempts++
            connection!.lastReconnectTime = now

            // Clean up dead connection
            try {
              eventSource.close()
            } catch (e) {
              // Ignore
            }
            globalEventSources.delete(url)

            // ✅ FIXED: Reconnect only if there are still listeners
            if (
              connection!.listeners.size > 0 ||
              connection!.errorListeners.size > 0 ||
              connection!.openListeners.size > 0
            ) {
              // ✅ FIXED: Set reconnect lock
              connection!.reconnectLock = true

              connection!.reconnectTimeout = setTimeout(() => {
                // ✅ FIXED: Real reconnect with force re-render
                cleanupDeadConnection(url)
                // Trigger re-render to force effect to run again and create new connection
                const reconnectFlag = globalObj.__SSE_RECONNECT_FLAG__ || {}
                reconnectFlag[url] = (reconnectFlag[url] || 0) + 1
                globalObj.__SSE_RECONNECT_FLAG__ = reconnectFlag

                // ✅ NEW: Force React re-render immediately so effect sees the reconnect flag
                try {
                  const updater = forceUpdateRef.current
                  if (typeof updater === 'function') {
                    updater((n: number) => n + 1)
                  }
                } catch (e) {
                  console.error(
                    '[useEventSource] Error forcing reconnect render:',
                    e
                  )
                }

                // ✅ FIXED: Release reconnect lock after reconnect attempt
                const newConnection = globalEventSources.get(url)
                if (newConnection) {
                  newConnection.reconnectLock = false
                }
              }, delay)
            }
          }
        } else if (readyState === EventSource.CONNECTING) {
          // Still connecting, notify error listeners
          connection!.errorListeners.forEach(
            (listener: (error: string) => void) => {
              try {
                listener('در حال اتصال...')
              } catch (e) {
                console.error('[useEventSource] Error in error listener:', e)
              }
            }
          )
        }
      }

      eventSource.onmessage = (ev) => {
        try {
          const parsedData = JSON.parse(ev.data)

          // Notify all data listeners
          connection!.listeners.forEach((listener: (data: any) => void) => {
            try {
              listener(parsedData)
            } catch (e) {
              console.error('[useEventSource] Error in data listener:', e)
            }
          })
        } catch (parseError) {
          // Ignore invalid JSON
          console.warn('[useEventSource] Failed to parse message:', parseError)
        }
      }

      // ✅ FIXED: Add event listener for NEW_CUSTOMER_REQUEST
      eventSource.addEventListener('NEW_CUSTOMER_REQUEST', (ev) => {
        try {
          const parsedData = JSON.parse(ev.data)

          // Notify all data listeners with the event
          connection!.listeners.forEach((listener: (data: any) => void) => {
            try {
              listener(parsedData)
            } catch (e) {
              console.error('[useEventSource] Error in event listener:', e)
            }
          })
        } catch (parseError) {
          console.warn(
            '[useEventSource] Failed to parse NEW_CUSTOMER_REQUEST event:',
            parseError
          )
        }
      })

      eventSource.addEventListener('REQUEST_PROCESSED', (ev) => {
        try {
          const parsedData = JSON.parse(ev.data)
          connection!.listeners.forEach((listener: (data: any) => void) => {
            try {
              listener(parsedData)
            } catch (e) {
              console.error('[useEventSource] Error in event listener:', e)
            }
          })
        } catch (parseError) {
          console.warn(
            '[useEventSource] Failed to parse REQUEST_PROCESSED event:',
            parseError
          )
        }
      })
    }

    // ✅ FIXED: Register this component's listeners
    listenerRef.current = (newData: any) => {
      if (isMountedRef.current) {
        setData(newData)
        setError(null)
      }
    }

    errorListenerRef.current = (errorMsg: string) => {
      if (isMountedRef.current) {
        setError(errorMsg)
        setOpen(false)
      }
    }

    openListenerRef.current = () => {
      if (isMountedRef.current) {
        setOpen(true)
        setError(null)
      }
    }

    connection.listeners.add(listenerRef.current)
    connection.errorListeners.add(errorListenerRef.current)
    connection.openListeners.add(openListenerRef.current)

    // If a close was scheduled (e.g., due to StrictMode remount), cancel it.
    if (connection.closeTimeout) {
      clearTimeout(connection.closeTimeout)
      connection.closeTimeout = null
    }

    // ✅ FIXED: Update state based on current connection status
    if (connection.eventSource.readyState === EventSource.OPEN) {
      if (isMountedRef.current) {
        setOpen(true)
        setError(null)
      }
    }

    // ✅ FIXED: Cleanup on unmount
    return () => {
      isMountedRef.current = false

      // Remove this component's listeners
      if (listenerRef.current) {
        connection.listeners.delete(listenerRef.current)
      }
      if (errorListenerRef.current) {
        connection.errorListeners.delete(errorListenerRef.current)
      }
      if (openListenerRef.current) {
        connection.openListeners.delete(openListenerRef.current)
      }

      // Close the shared connection when no one is listening anymore.
      // Debounce to avoid thrash during React 18 StrictMode mount/unmount cycles.
      if (
        connection.listeners.size === 0 &&
        connection.errorListeners.size === 0 &&
        connection.openListeners.size === 0
      ) {
        if (connection.closeTimeout) {
          clearTimeout(connection.closeTimeout)
          connection.closeTimeout = null
        }

        connection.closeTimeout = setTimeout(() => {
          const c = globalEventSources.get(url)
          if (!c) return
          if (
            c.listeners.size !== 0 ||
            c.errorListeners.size !== 0 ||
            c.openListeners.size !== 0
          ) {
            return
          }

          if (c.reconnectTimeout) {
            clearTimeout(c.reconnectTimeout)
            c.reconnectTimeout = null
          }
          if (c.closeTimeout) {
            clearTimeout(c.closeTimeout)
            c.closeTimeout = null
          }
          try {
            c.eventSource.close()
          } catch (e) {
            // Ignore errors when closing
          }
          globalEventSources.delete(url)
        }, 250)
      }
    }
  }, [url, enabled, sessionStatus, sessionUserId, shouldConnect])

  return { data, error, open }
}
