import { getSettings } from '@/lib/settings'
import { getAdminNotificationsData } from '@/lib/admin-notifications-data'
import { AdminDataProvider } from '@/components/admin/admin-data-provider'
import { AdminClientWrapper } from '@/components/admin/admin-client-wrapper'
import { requireAdmin } from '@/lib/authz'
import { redirect } from 'next/navigation'

/**
 * Admin layout that fetches shared data server-side to reduce redundant network calls.
 * This layout:
 * - Fetches settings once at the layout level (shared by all admin pages)
 * - Fetches admin notifications once at the layout level (shared by all admin pages)
 * - Provides this data via React Context to child components
 * - Ensures admin authorization before rendering
 */
export default async function AdminLayout({
  children
}: {
  children: React.ReactNode
}) {
  // Ensure user is admin (will redirect if not)
  try {
    await requireAdmin()
  } catch (error) {
    redirect('/auth/admin')
  }

  // Fetch settings and notifications in parallel at the layout level
  // This eliminates redundant API calls that would happen if each page/component fetched separately
  const [settings, notifications] = await Promise.all([
    getSettings().catch((err: unknown) => {
      console.error('Failed to fetch settings in admin layout:', err)
      return null
    }),
    getAdminNotificationsData().catch((err: unknown) => {
      console.error('Failed to fetch admin notifications in admin layout:', err)
      return {
        ok: false,
        notifications: [],
        counts: { unread: 0, pending: 0, expired: 0, suspicious: 0 }
      }
    })
  ])

  return (
    <AdminDataProvider
      initialSettings={settings}
      initialNotifications={
        notifications.ok
          ? {
              ...notifications,
              notifications: notifications.notifications.map((n) => ({
                ...n,
                description: n.description ?? undefined,
                link: n.link ?? undefined
              }))
            }
          : null
      }
    >
      <AdminClientWrapper>
        {children}
      </AdminClientWrapper>
    </AdminDataProvider>
  )
}
