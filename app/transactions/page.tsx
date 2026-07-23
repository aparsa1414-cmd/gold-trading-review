import { Suspense } from 'react'
import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import TransactionsClientWrapper from '@/components/transactions/transactions-client-wrapper'

async function TransactionsData({
  searchParams,
  session
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>
  session: any
}) {
  const params = await searchParams
  const urlParams = new URLSearchParams()
  if (params.type) urlParams.set('type', params.type)
  if (params.from) urlParams.set('from', params.from)
  if (params.to) urlParams.set('to', params.to)

  // Fetch from API (server-side) - use relative URL for better performance
  const headersList = await headers()
  const cookieHeader = headersList.get('cookie') || ''
  const host = headersList.get('host') || 'localhost:3000'
  const protocol = headersList.get('x-forwarded-proto') || 'http'
  const baseUrl = `${protocol}://${host}`

  const res = await fetch(
    `${baseUrl}/api/transactions?${urlParams.toString()}`,
    {
      cache: 'no-store',
      headers: {
        Cookie: cookieHeader
      }
    }
  )

  if (!res.ok) {
    return (
      <TransactionsClientWrapper
        initialRows={[]}
        initialOpening={{ financial: 0, weight: 0 }}
        initialUser={null}
        session={session}
        sessionStatus={session ? 'authenticated' : 'unauthenticated'}
      />
    )
  }

  const data = await res.json().catch(() => ({
    items: [],
    opening: { financial: 0, weight: 0 },
    user: null
  }))

  return (
    <TransactionsClientWrapper
      initialRows={data.items || []}
      initialOpening={data.opening || { financial: 0, weight: 0 }}
      initialUser={data.user || null}
      session={session}
      sessionStatus={session ? 'authenticated' : 'unauthenticated'}
    />
  )
}

function TransactionsSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-24 animate-pulse rounded-lg bg-muted" />
      <div className="h-64 animate-pulse rounded-lg bg-muted" />
    </div>
  )
}

export default async function TransactionsPage({
  searchParams
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>
}) {
  const session = await auth()

  // Check for session existence
  if (!session) {
    redirect('/auth/signin')
  }

  // Extract userId - session has both session.userId and session.user.id set by auth callback
  const userId = (session as any)?.userId || session?.user?.id

  // Only redirect if userId is truly missing (not just falsy values like empty string)
  if (!userId || typeof userId !== 'string') {
    redirect('/auth/signin')
  }

  return (
    <main className="space-y-4 md:space-y-6">
      <h1 className="text-xl font-bold sm:text-2xl">موجودی و گزارش حساب</h1>
      <Suspense fallback={<TransactionsSkeleton />}>
        <TransactionsData searchParams={searchParams} session={session} />
      </Suspense>
    </main>
  )
}
