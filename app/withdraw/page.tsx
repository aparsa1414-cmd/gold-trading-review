import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import { getWithdrawalsData } from '@/lib/withdrawal-data'
import { WithdrawForm } from '@/components/withdraw/withdraw-form'
import { WithdrawList } from '@/components/withdraw/withdraw-list'

// ✅ P2 FIX: Server Component for initial data fetching
export default async function WithdrawPage() {
  const session = await auth()
  const userId = (session as any)?.userId || (session as any)?.user?.id

  if (!userId) {
    redirect('/auth/signin')
  }

  // Fetch initial withdrawals on server
  const initialWithdrawals = await getWithdrawalsData(userId)

  return (
    <main className="space-y-6 sm:space-y-8">
      <h1 className="gradient-text heading-gold text-2xl font-bold sm:text-3xl">
        برداشت وجه
      </h1>
      <WithdrawForm />
      <WithdrawList initialWithdrawals={initialWithdrawals} />
    </main>
  )
}
