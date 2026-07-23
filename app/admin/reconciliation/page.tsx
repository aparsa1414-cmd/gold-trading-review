import { getAdminReconciliationData } from '@/lib/admin-reconciliation-data'
import { ReconciliationClient } from '@/components/admin/reconciliation-client'

export default async function ReconciliationPage() {
  // Fetch initial data server-side
  const initialLogs = await getAdminReconciliationData()

  return <ReconciliationClient initialLogs={initialLogs} />
}
