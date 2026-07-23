import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import { AllocationReportClient } from '@/components/reports/allocation-report-client'
import { getDashboardBalanceData } from '@/lib/dashboard-data'

export default async function AllocationReportPage() {
  const session = await auth()
  const userId = (session as any)?.userId || (session as any)?.user?.id

  if (!userId) {
    redirect('/auth/signin')
  }

  const balanceData = await getDashboardBalanceData(userId)

  return <AllocationReportClient initialData={balanceData} />
}
