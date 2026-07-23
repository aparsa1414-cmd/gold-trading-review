import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import { TransferClient } from '@/components/transfer/transfer-client'

export default async function TransferPage() {
  const session = await auth()
  const userId = (session as any)?.userId || session?.user?.id

  if (!userId) {
    redirect('/auth/signin')
  }

  return <TransferClient />
}
