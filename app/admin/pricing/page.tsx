import { getAdminSession } from '@/lib/admin-session'
import { PricingV2Client } from '@/components/admin/pricing/pricing-v2-client'

export default async function AdminPricingPage() {
  let role: string | undefined
  try {
    const session = await getAdminSession()
    role = session?.user?.role
  } catch {
    // fallback: role stays undefined
  }

  return <PricingV2Client role={role} />
}
