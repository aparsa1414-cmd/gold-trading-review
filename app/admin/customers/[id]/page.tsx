import { requireAdmin } from '@/lib/authz'
import AdminCustomerProfileClient from '@/components/admin/customer-profile-client'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function AdminCustomerProfilePage({ params }: PageProps) {
  // ✅ FIXED: در Next.js 15 باید params را await کنیم
  const { id } = await params
  
  // اطمینان از این‌که فقط ادمین‌ها به پروفایل مشتری دسترسی دارند
  await requireAdmin()

  return <AdminCustomerProfileClient id={id} />
}
