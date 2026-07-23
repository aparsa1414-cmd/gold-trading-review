'use client'
import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  createContext,
  useContext,
  type ReactNode
} from 'react'
import { useSession } from 'next-auth/react'
import { usePathname } from 'next/navigation'
import { apiFetch, apiPostJson } from '@/lib/api'
import { GlobalModal } from './notification-modal'
import type {
  ResolutionNotificationsResponse,
  ResolutionNotification,
  AcknowledgeResolutionsRequest,
  AcknowledgeResolutionsResponse
} from '@/lib/resolution-notifications-types'

// ============================================================================
// Type Definitions
// ============================================================================

type ToastVariant = 'default' | 'success' | 'error' | 'warning'

export type ToastNotification = {
  type: 'toast'
  id: string
  title: string
  description?: string
  variant?: ToastVariant
  createdAt: number
  read?: boolean
}

export type ResolutionNotificationWithType = ResolutionNotification & {
  type: 'resolution'
}

export type UnifiedNotification =
  | ToastNotification
  | ResolutionNotificationWithType

type ModalPayload = {
  title: string
  description?: string
  variant?: ToastVariant
}

// ============================================================================
// Context Types
// ============================================================================

type NotificationsContextType = {
  toasts: ToastNotification[]
  resolutions: ResolutionNotificationWithType[]
  allNotifications: UnifiedNotification[]
}

type ActionsContextType = {
  // Toast actions
  showToast: (
    t: Omit<ToastNotification, 'id' | 'createdAt' | 'read' | 'type'>
  ) => string
  hideToast: (id: string) => void
  markToastRead: (id: string) => void
  markAllToastsRead: () => void
  clearToasts: () => void

  // Resolution actions
  fetchResolutions: () => Promise<void>
  acknowledgeResolutions: (ids: string[]) => Promise<void>
  acknowledgeAllResolutions: () => Promise<void>

  // Modal
  showModal?: (m: ModalPayload) => void
  hideModal?: () => void
  modal?: ModalPayload | null

  // Computed
  unreadToastCount: number
  unseenResolutionCount: number
  totalUnreadCount: number

  // Loading states
  loadingResolutions: boolean
  acknowledgingResolutions: boolean
  resolutionsError: Error | null
}

const NotificationsContext = createContext<
  NotificationsContextType | undefined
>(undefined)
const ActionsContext = createContext<ActionsContextType | undefined>(undefined)

// ============================================================================
// Constants
// ============================================================================

const MAX_TOASTS_IN_MEMORY = 50

// ============================================================================
// Client-Only Modal Wrapper
// ============================================================================

function ClientOnlyGlobalModal({
  payload,
  onCloseAction
}: {
  payload: ModalPayload | null
  onCloseAction?: () => void
}) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted || !payload) return null

  // Convert ToastVariant to ModalPayload variant (remove 'warning')
  const modalPayload = {
    ...payload,
    variant:
      payload.variant === 'warning'
        ? 'error'
        : ((payload.variant === 'default' ||
          payload.variant === 'success' ||
          payload.variant === 'error'
            ? payload.variant
            : 'default') as 'default' | 'success' | 'error')
  }

  return <GlobalModal payload={modalPayload} onCloseAction={onCloseAction} />
}

// ============================================================================
// Provider Component
// ============================================================================

export function UnifiedNotificationProvider({
  children
}: {
  children: ReactNode
}) {
  // Get current path and session
  const pathname = usePathname()
  const { data: session, status: sessionStatus } = useSession()

  // Check if on admin route
  const isOnAdminRoute = pathname?.startsWith('/admin') ?? false

  // Check if user is admin
  const role = (session?.user as any)?.role
  const isAdminUser = role === 'ADMIN' || role === 'SUPER_ADMIN'

  // Customer is authenticated only if: authenticated AND not admin user
  const isCustomerAuthenticated =
    sessionStatus === 'authenticated' && session?.user && !isAdminUser

  // Toast state
  const [toasts, setToasts] = useState<ToastNotification[]>([])
  const [modal, setModal] = useState<ModalPayload | null>(null)

  // Resolution state
  const [resolutions, setResolutions] = useState<
    ResolutionNotificationWithType[]
  >([])
  const [loadingResolutions, setLoadingResolutions] = useState(false)
  const [acknowledgingResolutions, setAcknowledgingResolutions] =
    useState(false)
  const [resolutionsError, setResolutionsError] = useState<Error | null>(null)

  // ============================================================================
  // Toast Actions
  // ============================================================================

  const showToast = useCallback(
    (t: Omit<ToastNotification, 'id' | 'createdAt' | 'read' | 'type'>) => {
      const notificationId = Math.random().toString(36).slice(2)
      setToasts((prev) => {
        const newToasts = [
          ...prev,
          {
            type: 'toast' as const,
            id: notificationId,
            createdAt: Date.now(),
            read: false,
            ...t
          }
        ]
        return newToasts.slice(-MAX_TOASTS_IN_MEMORY)
      })
      return notificationId
    },
    []
  )

  const hideToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((x) => x.id !== id))
  }, [])

  const markToastRead = useCallback((id: string) => {
    setToasts((prev) =>
      prev.map((x) => (x.id === id ? { ...x, read: true } : x))
    )
  }, [])

  const markAllToastsRead = useCallback(() => {
    setToasts((prev) => prev.map((x) => ({ ...x, read: true })))
  }, [])

  const clearToasts = useCallback(() => {
    setToasts([])
  }, [])

  // ============================================================================
  // Resolution Actions
  // ============================================================================

  const fetchResolutions = useCallback(async () => {
    // ✅ FIXED: Guard against admin routes and admin users
    if (!isCustomerAuthenticated || isOnAdminRoute) {
      if (process.env.NODE_ENV === 'development') {
        console.debug(
          '[UnifiedNotificationProvider] Skipping resolutions fetch',
          { isCustomerAuthenticated, isOnAdminRoute, isAdminUser }
        )
      }
      setResolutions([])
      setResolutionsError(null)
      return
    }

    try {
      setLoadingResolutions(true)
      setResolutionsError(null)

      const response = await apiFetch<ResolutionNotificationsResponse>(
        '/api/customer/resolutions',
        { cache: 'no-store' }
      )

      if (response.ok && Array.isArray(response.items)) {
        const normalized = response.items.map((item) => ({
          ...item,
          type: 'resolution' as const,
          createdAt:
            typeof item.createdAt === 'string'
              ? new Date(item.createdAt)
              : item.createdAt,
          seenAt: item.seenAt
            ? typeof item.seenAt === 'string'
              ? new Date(item.seenAt)
              : item.seenAt
            : null
        }))
        setResolutions(normalized)
      } else {
        setResolutions([])
        // Only set error if it's not a 401 (unauthorized) - that's expected when not logged in
        if (
          response.error &&
          !response.error.includes('unauthorized') &&
          !response.error.includes('401')
        ) {
          setResolutionsError(new Error(response.error))
        }
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      // Only set error if it's not a 401 (unauthorized) - that's expected when not logged in
      const errorMessage = error.message || String(err)
      if (
        !errorMessage.includes('unauthorized') &&
        !errorMessage.includes('401') &&
        !errorMessage.includes('دسترسی غیرمجاز')
      ) {
        setResolutionsError(error)
        console.error('Failed to fetch resolution notifications:', error)
      }
      setResolutions([])
    } finally {
      setLoadingResolutions(false)
    }
  }, [isCustomerAuthenticated, isOnAdminRoute, isAdminUser])

  const acknowledgeResolutions = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return

      // ✅ FIXED: Guard against admin routes and admin users
      if (!isCustomerAuthenticated || isOnAdminRoute) {
        return
      }

      try {
        setAcknowledgingResolutions(true)
        setResolutionsError(null)

        const response = await apiPostJson<AcknowledgeResolutionsResponse>(
          '/api/customer/resolutions/ack',
          { ids } as AcknowledgeResolutionsRequest
        )

        if (response.ok) {
          setResolutions((prev) => prev.filter((n) => !ids.includes(n.id)))
        } else {
          const errorMsg = response.error || 'خطا در ثبت مشاهده اعلان‌ها'
          setResolutionsError(new Error(errorMsg))
          throw new Error(errorMsg)
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err))
        // Only set error if it's not a 401 (unauthorized) - that's expected when not logged in
        const errorMessage = error.message || String(err)
        if (
          !errorMessage.includes('unauthorized') &&
          !errorMessage.includes('401') &&
          !errorMessage.includes('دسترسی غیرمجاز')
        ) {
          setResolutionsError(error)
          console.error('Failed to acknowledge notifications:', error)
        }
        throw error
      } finally {
        setAcknowledgingResolutions(false)
      }
    },
    [isCustomerAuthenticated, isOnAdminRoute, isAdminUser]
  )

  const acknowledgeAllResolutions = useCallback(async () => {
    const allIds = resolutions.map((n) => n.id)
    if (allIds.length === 0) return
    await acknowledgeResolutions(allIds)
  }, [resolutions, acknowledgeResolutions])

  // ============================================================================
  // Modal Actions
  // ============================================================================

  const showModal = useCallback((m: ModalPayload) => {
    setModal(m)
  }, [])

  const hideModal = useCallback(() => {
    setModal(null)
  }, [])

  // ============================================================================
  // Computed Values
  // ============================================================================

  const unreadToastCount = useMemo(() => {
    return toasts.filter((t) => !t.read).length
  }, [toasts])

  const unseenResolutionCount = useMemo(() => {
    return resolutions.filter((r) => r.seenAt === null).length
  }, [resolutions])

  const totalUnreadCount = useMemo(() => {
    return unreadToastCount + unseenResolutionCount
  }, [unreadToastCount, unseenResolutionCount])

  const allNotifications = useMemo<UnifiedNotification[]>(() => {
    return [...toasts, ...resolutions].sort((a, b) => {
      const aTime =
        a.type === 'toast' ? a.createdAt : new Date(a.createdAt).getTime()
      const bTime =
        b.type === 'toast' ? b.createdAt : new Date(b.createdAt).getTime()
      return bTime - aTime // newest first
    })
  }, [toasts, resolutions])

  // NOTE: Customer UI no longer surfaces "نتایج درخواستها".
  // Keep resolution state/actions for compatibility, but do not generate toasts for them.

  // ============================================================================
  // Context Values
  // ============================================================================

  const notificationsValue = useMemo(
    () => ({
      toasts,
      resolutions,
      allNotifications
    }),
    [toasts, resolutions, allNotifications]
  )

  const actionsValue = useMemo(
    () => ({
      showToast,
      hideToast,
      markToastRead,
      markAllToastsRead,
      clearToasts,
      fetchResolutions,
      acknowledgeResolutions,
      acknowledgeAllResolutions,
      showModal,
      hideModal,
      modal,
      unreadToastCount,
      unseenResolutionCount,
      totalUnreadCount,
      loadingResolutions,
      acknowledgingResolutions,
      resolutionsError
    }),
    [
      showToast,
      hideToast,
      markToastRead,
      markAllToastsRead,
      clearToasts,
      fetchResolutions,
      acknowledgeResolutions,
      acknowledgeAllResolutions,
      showModal,
      hideModal,
      modal,
      unreadToastCount,
      unseenResolutionCount,
      totalUnreadCount,
      loadingResolutions,
      acknowledgingResolutions,
      resolutionsError
    ]
  )

  return (
    <NotificationsContext.Provider value={notificationsValue}>
      <ActionsContext.Provider value={actionsValue}>
        {children}
        <ClientOnlyGlobalModal payload={modal} onCloseAction={hideModal} />
      </ActionsContext.Provider>
    </NotificationsContext.Provider>
  )
}

// ============================================================================
// Hooks
// ============================================================================

// ✅ FIXED: Default no-op values for when provider is not mounted (SSR)
const defaultNotifications: NotificationsContextType = {
  toasts: [],
  resolutions: [],
  allNotifications: []
}

const defaultActions: ActionsContextType = {
  showToast: () => '',
  hideToast: () => {},
  markToastRead: () => {},
  markAllToastsRead: () => {},
  clearToasts: () => {},
  fetchResolutions: async () => {},
  acknowledgeResolutions: async () => {},
  acknowledgeAllResolutions: async () => {},
  showModal: () => {},
  hideModal: () => {},
  modal: null,
  unreadToastCount: 0,
  unseenResolutionCount: 0,
  totalUnreadCount: 0,
  loadingResolutions: false,
  acknowledgingResolutions: false,
  resolutionsError: null
}

export function useUnifiedNotifications() {
  const notifications = useContext(NotificationsContext)
  // ✅ FIXED: Return default values instead of throwing during SSR
  if (!notifications) return defaultNotifications
  return notifications
}

export function useNotificationActions() {
  const actions = useContext(ActionsContext)
  // ✅ FIXED: Return default values instead of throwing during SSR
  if (!actions) return defaultActions
  return actions
}

// Combined hook for backward compatibility
export function useNotifications() {
  const notifications = useUnifiedNotifications()
  const actions = useNotificationActions()

  return {
    ...notifications,
    ...actions
  }
}
