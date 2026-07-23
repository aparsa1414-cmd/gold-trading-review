'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { CustomerInventory } from '@/components/admin/customer-inventory'

interface AdminInventoryClientProps {
  initialCustomers: any[]
  initialProducts: any[]
  initialInventory: any[]
}

export default function AdminInventoryClient({
  initialCustomers,
  initialProducts,
  initialInventory
}: AdminInventoryClientProps) {
  const [customers, setCustomers] = React.useState<any[]>(initialCustomers)
  const [products, setProducts] = React.useState<any[]>(initialProducts)
  const [inventory, setInventory] = React.useState<any[]>(initialInventory)
  const [selectedCustomer, setSelectedCustomer] = React.useState<string>('all')
  const [selectedProduct, setSelectedProduct] = React.useState<string>('all')
  const [viewMode, setViewMode] = React.useState<'detailed' | 'customer'>(
    'customer'
  )

  const toFaUnit = (unit?: string) => {
    switch (unit) {
      case 'GRAM':
        return 'گرم'
      case 'PIECE':
        return 'عدد'
      case 'MESGHAL':
        return 'مثقال'
      default:
        return 'گرم'
    }
  }

  const filteredInventory = React.useMemo(() => {
    let filtered = inventory

    if (selectedCustomer && selectedCustomer !== 'all') {
      filtered = filtered.filter(
        (item: any) => item.userId === selectedCustomer
      )
    }

    if (selectedProduct && selectedProduct !== 'all') {
      filtered = filtered.filter(
        (item: any) => item.productId === selectedProduct
      )
    }

    return filtered
  }, [inventory, selectedCustomer, selectedProduct])

  const getCustomerName = (userId: string) => {
    const customer = customers.find((c: any) => c.id === userId)
    return customer
      ? `${customer.firstName || ''} ${customer.lastName || ''}`.trim() ||
          customer.phone
      : 'نامشخص'
  }

  const getProductName = (productId: string) => {
    const product = products.find((p: any) => p.id === productId)
    return product ? product.name : 'نامشخص'
  }

  const getProductUnit = (productId: string) => {
    const product = products.find((p: any) => p.id === productId)
    return product ? toFaUnit(product.unit) : 'گرم'
  }

  return (
    <main className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">مدیریت موجودی</h1>
          <p className="text-muted-foreground">
            مدیریت موجودی محصولات و مشتریان
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={viewMode === 'customer' ? 'default' : 'outline'}
            onClick={() => setViewMode('customer')}
            size="sm"
          >
            موجودی مشتریان
          </Button>
          <Button
            variant={viewMode === 'detailed' ? 'default' : 'outline'}
            onClick={() => setViewMode('detailed')}
            size="sm"
          >
            جزئیات محصولات
          </Button>
        </div>
      </div>

      {viewMode === 'customer' ? (
        <CustomerInventory
          customers={customers}
          products={products}
          inventory={inventory}
        />
      ) : (
        <>
          {/* فیلترها */}
          <Card className="p-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="customer-filter">مشتری</Label>
                <Select
                  value={selectedCustomer}
                  onValueChange={setSelectedCustomer}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="همه مشتریان" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">همه مشتریان</SelectItem>
                    {customers.map((customer: any) => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {`${customer.firstName || ''} ${customer.lastName || ''}`.trim() ||
                          customer.phone}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="product-filter">محصول</Label>
                <Select
                  value={selectedProduct}
                  onValueChange={setSelectedProduct}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="همه محصولات" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">همه محصولات</SelectItem>
                    {products.map((product: any) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>تعداد نتایج</Label>
                <div className="text-sm text-muted-foreground">
                  {filteredInventory.length} مورد یافت شد
                </div>
              </div>
            </div>
          </Card>

          {/* لیست موجودی */}
          <div className="grid gap-4">
            {filteredInventory.length === 0 ? (
              <Card className="p-8 text-center">
                <p className="text-muted-foreground">هیچ موردی یافت نشد</p>
              </Card>
            ) : (
              filteredInventory.map((item: any, index: number) => (
                <Card
                  key={`${item.userId}-${item.productId}-${index}`}
                  className="p-6"
                >
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">
                        مشتری
                      </Label>
                      <p className="font-medium">
                        {getCustomerName(item.userId)}
                      </p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">
                        محصول
                      </Label>
                      <p className="font-medium">
                        {getProductName(item.productId)}
                      </p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">
                        مقدار
                      </Label>
                      <p className="font-medium">
                        {item.quantity} {getProductUnit(item.productId)}
                      </p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">
                        تاریخ
                      </Label>
                      <p className="font-medium">
                        {new Date(item.createdAt).toLocaleDateString('fa-IR')}
                      </p>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </>
      )}
    </main>
  )
}
