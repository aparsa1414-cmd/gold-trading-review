import { getAdminSession } from '@/lib/admin-session'
import { BackupCenterClient } from '@/components/admin/backup-center-client'

export default async function AdminBackupsPage() {
  const session = await getAdminSession()
  const role = session?.user?.role

  return <BackupCenterClient role={role} />
}
