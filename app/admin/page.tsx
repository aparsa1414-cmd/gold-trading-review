import { Suspense } from 'react'
import { getAdminDashboardData } from '@/lib/admin-data'
import { OptimizedAdminDashboard } from '@/components/admin/optimized-dashboard'
import { fetchPendingAdminRequests } from '@/lib/admin-requests'
import { SkeletonDashboard } from '@/components/ui/skeleton-loaders'

// ✅ FIXED: جدا کردن بخش‌ها برای streaming بهتر
async function AdminDashboardContent() {
  try {
    // ✅ اجرای موازی برای سرعت بیشتر
    const [metricsResult, pendingRequests] = await Promise.all([
      getAdminDashboardData().catch((err) => {
        console.error('Error fetching admin dashboard data:', err)
        return { ok: false, error: 'Failed to load dashboard data' }
      }),
      fetchPendingAdminRequests().catch((err) => {
        console.error('Error fetching pending requests:', err)
        return null
      })
    ])

    const metrics = metricsResult.ok ? metricsResult : null
    const pending =
      pendingRequests && 'ok' in pendingRequests && pendingRequests.ok === true
        ? pendingRequests
        : null

    return (
      <OptimizedAdminDashboard
        initialMetrics={metrics}
        initialPending={pending}
      />
    )
  } catch (error) {
    console.error('AdminDashboardContent error:', error)
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <h1 className="mb-4 text-2xl font-bold">خطا در بارگذاری داشبورد</h1>
          <p className="text-muted-foreground">لطفاً صفحه را رفرش کنید</p>
        </div>
      </div>
    )
  }
}

export default function AdminPage() {
  // احراز هویت ادمین در لایه `app/admin/layout.tsx` انجام می‌شود
  // این کامپوننت فقط مسئول رندر داشبورد است
  return (
    <Suspense
      fallback={
        <div className="min-h-screen p-6">
          <SkeletonDashboard />
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  )
}
