import { Suspense } from 'react'
import { fetchPendingAdminRequests } from '@/lib/admin-requests'
import { AdminRequestsWrapper } from '@/components/admin/admin-requests-wrapper'
import { Spinner } from '@/components/ui/spinner'

// ✅ FIXED: Server-side component برای initial data
async function AdminRequestsContent() {
  try {
    const pendingRequests = await fetchPendingAdminRequests()

    if (!pendingRequests.ok) {
      return (
        <main className="space-y-6">
          <h1 className="gradient-text heading-gold text-3xl font-bold">
            درخواست‌های مشتریان
          </h1>
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <p className="text-red-600">خطا در بارگذاری درخواست‌ها</p>
            </div>
          </div>
        </main>
      )
    }

    return <AdminRequestsWrapper initialData={pendingRequests} />
  } catch (error) {
    console.error('AdminRequestsContent error:', error)
    return (
      <main className="space-y-6">
        <h1 className="gradient-text heading-gold text-3xl font-bold">
          درخواست‌های مشتریان
        </h1>
        <div className="flex items-center justify-center py-20">
          <div className="text-center">
            <p className="text-red-600">خطا در بارگذاری</p>
          </div>
        </div>
      </main>
    )
  }
}

export default async function AdminRequestsPage() {
  return (
    <Suspense
      fallback={
        <main className="space-y-6">
          <h1 className="gradient-text heading-gold text-3xl font-bold">
            درخواست‌های مشتریان
          </h1>
          <div className="flex items-center justify-center py-20">
            <Spinner />
          </div>
        </main>
      }
    >
      <AdminRequestsContent />
    </Suspense>
  )
}
