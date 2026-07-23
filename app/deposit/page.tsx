import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import { getDepositsData } from '@/lib/deposit-data'
import { DepositForm } from '@/components/deposit/deposit-form'
import { DepositList } from '@/components/deposit/deposit-list'

export const dynamic = 'force-dynamic'

// ✅ P2 FIX: Server Component for initial data fetching
export default async function DepositPage() {
  const session = await auth()
  const userId = (session as any)?.userId || (session as any)?.user?.id

  if (!userId) {
    redirect('/auth/signin')
  }

  // Fetch initial deposits on server
  const initialDeposits = await getDepositsData(userId)

  return (
    <main className="space-y-6 sm:space-y-8">
      <h1 className="gradient-text heading-gold text-2xl font-bold sm:text-3xl">
        واریز وجه
      </h1>
      <DepositForm />
      <DepositList initialDeposits={initialDeposits} />
    </main>
  )
}
