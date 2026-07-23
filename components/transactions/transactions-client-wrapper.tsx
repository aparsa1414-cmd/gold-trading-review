'use client'
import dynamic from 'next/dynamic'
import type { Session } from 'next-auth'

const TransactionsClient = dynamic(
  () =>
    import('@/components/transactions/transactions-client').then((m) => ({
      default: m.TransactionsClient
    })),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-lg bg-muted" />
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      </div>
    )
  }
)

interface TransactionsClientWrapperProps {
  initialRows: any[]
  initialOpening: { financial: number; weight: number }
  initialUser: {
    id: string
    name?: string | null
    phone?: string | null
  } | null
  session?: Session | null
  sessionStatus?: 'authenticated' | 'unauthenticated' | 'loading'
}

export default function TransactionsClientWrapper(
  props: TransactionsClientWrapperProps
) {
  return <TransactionsClient {...props} />
}
