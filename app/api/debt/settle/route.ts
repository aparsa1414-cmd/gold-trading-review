import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { settleDebtFromCash } from '@/lib/finance'
import { withErrorHandler } from '@/lib/error-handler'

export const runtime = 'nodejs'

export const POST = withErrorHandler(async () => {
  const session = await auth()
  const userId = session?.user?.id

  if (!userId) {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  const result = await settleDebtFromCash(userId)

  return NextResponse.json({
    ok: true,
    settled: result.settled
  })
})
