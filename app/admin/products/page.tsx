import { getAdminProductsData } from '@/lib/admin-products-data'
import { ProductsClient } from '@/components/admin/products-client'

export default async function AdminProductsPage() {
  // Fetch initial data server-side
  const initialProducts = await getAdminProductsData()

  return <ProductsClient initialProducts={initialProducts} />
}
