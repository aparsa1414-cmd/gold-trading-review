'use client'
import { useState, useEffect, useRef } from 'react'
import { useToast } from '@/hooks/use-toast'
import { rialToToman, formatCurrencyToman } from '@/lib/format'
import { useNotify } from '@/hooks/useNotify'
import { useEventSource } from '@/hooks/useEventSource'
import type { Session } from 'next-auth'

/**
 * هوک مسئول نوتیف خوش‌آمدگویی پس از لاگین
 * - فقط یک بار در هر سشن
 * - هم Toast پایین صفحه و هم نوتیف در Dropdown
 */
function useWelcomeNotification(options: {
  session?: Session | null
  status: 'authenticated' | 'unauthenticated' | 'loading'
}) {
  const { session, status } = options
  const { toast } = useToast()
  const { show, hide } = useNotify()

  const prevStatusRef = useRef<string | null>(null)

  // خواندن وضعیت از sessionStorage در mount
  const welcomeShownRef = useRef<string | null>(null)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedUserId = sessionStorage.getItem('welcomeShownUserId')
      if (storedUserId) {
        welcomeShownRef.current = storedUserId
      }
    }
  }, [])

  useEffect(() => {
    const prev = prevStatusRef.current
    const userId = (session?.user as any)?.id || (session?.user as any)?.userId

    const storedUserId =
      typeof window !== 'undefined'
        ? sessionStorage.getItem('welcomeShownUserId')
        : null

    if (
      status === 'authenticated' &&
      prev !== 'authenticated' &&
      userId &&
      storedUserId !== userId
    ) {
      const user = session?.user as any
      let displayName: string | undefined = undefined

      if (user?.name) {
        displayName = user.name
      } else if (user?.firstName) {
        displayName =
          [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
          undefined
      }

      const title = displayName ? `خوش آمدید ${displayName} 🌟` : 'خوش آمدید 🌟'
      const description = displayName
        ? `به پنل کاربری طلافروشی نیشابوری خوش آمدید. ${displayName} عزیز، امیدواریم تجربه خوبی داشته باشید.`
        : 'به پنل کاربری طلافروشی نیشابوری خوش آمدید. امیدواریم تجربه خوبی داشته باشید.'

      // Toast پایین صفحه
      toast({ title, description, variant: 'info', duration: 4000 })

      // نوتیف داخل Dropdown
      const notificationId = show({ title, description })

      if (typeof window !== 'undefined') {
        sessionStorage.setItem('welcomeShownUserId', userId)
      }
      welcomeShownRef.current = userId

      const autoHideTimeout = setTimeout(() => {
        hide(notificationId)
      }, 5000)

      return () => {
        clearTimeout(autoHideTimeout)
      }
    }

    if (status !== 'authenticated' && prev === 'authenticated') {
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('welcomeShownUserId')
      }
      welcomeShownRef.current = null
    }

    prevStatusRef.current = status
  }, [status, session?.user, toast, show, hide])
}

/**
 * هوک مسئول نوتیف‌های realtime (تراکنش جدید و تغییر موجودی)
 */
function useRealtimeBalanceNotifications(
  userLive: { cash?: number; lastTx?: any } | undefined | null
) {
  const { toast } = useToast()
  const { show } = useNotify()
  const prev = useRef<{ cash?: number; lastTxId?: string } | null>(null)

  useEffect(() => {
    if (!userLive) return

    const lastTx = (userLive as any)?.lastTx as
      | { id?: string; type?: string; amount?: number }
      | undefined
    const lastId = lastTx?.id
    const txType = lastTx?.type
    const txAmount =
      typeof lastTx?.amount === 'number' ? lastTx?.amount : undefined
    const cash = typeof userLive.cash === 'number' ? userLive.cash : undefined

    // تراکنش جدید (به جز اولین لود)
    if (lastId && prev.current?.lastTxId && lastId !== prev.current.lastTxId) {
      let title = 'تراکنش جدید'
      let description: string | undefined = undefined
      const amt =
        typeof txAmount === 'number'
          ? formatCurrencyToman(rialToToman(Number(txAmount)))
          : undefined

      switch (txType) {
        case 'DEPOSIT':
          title = 'واریز تایید شد'
          description = amt
          break
        case 'WITHDRAWAL':
          title = 'برداشت پردازش شد'
          description = amt
          break
        case 'TRANSFER':
          title = 'حواله انجام شد'
          description = amt
          break
        case 'TRADE':
          title = 'معامله ثبت/انجام شد'
          description = amt
          break
        default:
          title = 'تراکنش جدید'
          description = undefined
      }

      toast({ title, description, variant: 'success', duration: 6000 })
      show({ title, description })
    }

    // تغییر موجودی نقد
    if (
      typeof cash === 'number' &&
      typeof prev.current?.cash === 'number' &&
      cash !== prev.current?.cash
    ) {
      const diff = cash - (prev.current?.cash ?? 0)
      if (Math.abs(diff) > 0) {
        const sign = diff > 0 ? '+' : '−'
        const tomanDiff = rialToToman(Math.abs(diff))
        const desc = `${sign}${formatCurrencyToman(tomanDiff)}`
        toast({ title: 'تغییر موجودی', description: desc, duration: 6000 })
        show({ title: 'تغییر موجودی', description: desc })
      }
    }

    prev.current = { cash, lastTxId: lastId }
  }, [userLive, toast, show])
}

// Shows welcome toast on each login and reacts to realtime user SSE toasts
export function ClientNotificationsInner({
  session,
  sessionStatus
}: {
  session?: Session | null
  sessionStatus?: 'authenticated' | 'unauthenticated' | 'loading'
}) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const status =
    sessionStatus || (session ? 'authenticated' : 'unauthenticated')
  const userId =
    (session?.user as any)?.id || (session?.user as any)?.userId || null

  const canConnect =
    mounted &&
    status === 'authenticated' &&
    userId &&
    typeof userId === 'string' &&
    userId.trim() !== ''

  const { data: userLive } = useEventSource<{
    cash?: number
    assetSummary?: Record<string, number>
    lastTx?: any
  }>('/api/realtime/user', {
    enabled: canConnect,
    sessionStatus: status,
    sessionUserId: userId
  })

  useWelcomeNotification({ session, status })
  useRealtimeBalanceNotifications(userLive)

  return null
}
