import { getAdminCustomersData } from '@/lib/admin-customers-data'
import { CustomersClient } from '@/components/admin/customers-client'

export const dynamic = 'force-dynamic'

export default async function AdminCustomersPage() {
  // Fetch initial data server-side
  const { items, pagination } = await getAdminCustomersData()

  return (
    <CustomersClient
      initialCustomers={items}
      initialPagination={pagination}
    />
  )
}
