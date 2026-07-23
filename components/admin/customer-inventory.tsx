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
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Search, User, Package, TrendingUp, DollarSign } from 'lucide-react'
import Link from 'next/link'
import { useDebounce } from '@/lib/utils/debounce'

interface CustomerInventoryProps {
  customers: any[]
  products: any[]
  inventory: any[]
}

interface CustomerSummary {
  id: string
  name: string
  phone: string
  totalValue: number
  totalWeight: number
  itemCount: number
  products: any[]
}

export function CustomerInventory({
  customers,
  products,
  inventory
}: CustomerInventoryProps) {
  const [searchTerm, setSearchTerm] = React.useState('')
  const [sortBy, setSortBy] = React.useState<
    'name' | 'value' | 'weight' | 'items'
  >('value')
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('desc')
  const [selectedCustomer, setSelectedCustomer] = React.useState<string>('all')
  const [balanceFilter, setBalanceFilter] = React.useState<
    'ALL' | 'POSITIVE' | 'NEGATIVE'
  >('ALL')

  // ✅ FIXED: Debounce search input
  const debouncedSearchTerm = useDebounce(searchTerm, 300)

  // Calculate customer summaries
  const customerSummaries = React.useMemo(() => {
    const summaries = new Map<string, CustomerSummary>()

    // Initialize summaries for all customers
    customers.forEach((customer) => {
      summaries.set(customer.id, {
        id: customer.id,
        name:
          `${customer.firstName || ''} ${customer.lastName || ''}`.trim() ||
          customer.phone,
        phone: customer.phone,
        totalValue: 0,
        totalWeight: 0,
        itemCount: 0,
        products: []
      })
    })

    // Process inventory items
    inventory.forEach((item) => {
      const customer = summaries.get(item.userId)
      if (customer) {
        const product = products.find((p) => p.id === item.productId)
        if (product) {
          // Use precomputed valuation from server if available (valueToman), fallback to 0
          const valueToman =
            typeof item.valueToman === 'number' ? item.valueToman : 0

          customer.totalValue += valueToman
          customer.totalWeight += item.quantity
          customer.itemCount += 1
          customer.products.push({
            ...item,
            productName: product.name,
            productSymbol: product.symbol,
            productUnit: product.unit,
            value: valueToman
          })
        }
      }
    })

    return Array.from(summaries.values()).filter(
      (summary) => summary.itemCount > 0
    ) // Only show customers with inventory
  }, [customers, products, inventory])

  // Global stats for header
  const globalStats = React.useMemo(() => {
    let totalPositiveWeight = 0
    let totalNegativeWeight = 0
    let debtorsCount = 0

    customerSummaries.forEach((summary) => {
      if (summary.totalWeight > 0) {
        totalPositiveWeight += summary.totalWeight
      } else if (summary.totalWeight < 0) {
        totalNegativeWeight += Math.abs(summary.totalWeight)
        debtorsCount += 1
      }
    })

    return {
      totalCustomers: customerSummaries.length,
      totalPositiveWeight,
      totalNegativeWeight,
      debtorsCount
    }
  }, [customerSummaries])

  // Filter and sort summaries
  const filteredSummaries = React.useMemo(() => {
    let filtered = customerSummaries

    // ✅ FIXED: Filter by debounced search term
    if (debouncedSearchTerm) {
      const term = debouncedSearchTerm.toLowerCase()
      filtered = filtered.filter(
        (summary) =>
          summary.name.toLowerCase().includes(term) ||
          summary.phone.includes(term)
      )
    }

    // Filter by selected customer
    if (selectedCustomer !== 'all') {
      filtered = filtered.filter((summary) => summary.id === selectedCustomer)
    }

    // Filter by balance state (positive / negative)
    if (balanceFilter === 'POSITIVE') {
      filtered = filtered.filter((summary) => summary.totalWeight > 0)
    } else if (balanceFilter === 'NEGATIVE') {
      filtered = filtered.filter((summary) => summary.totalWeight < 0)
    }

    // Sort summaries
    filtered.sort((a, b) => {
      if (sortBy === 'name') {
        return sortOrder === 'asc'
          ? a.name.localeCompare(b.name, 'fa')
          : b.name.localeCompare(a.name, 'fa')
      }

      let aValue: number, bValue: number

      switch (sortBy) {
        case 'value':
          aValue = a.totalValue
          bValue = b.totalValue
          break
        case 'weight':
          aValue = a.totalWeight
          bValue = b.totalWeight
          break
        case 'items':
          aValue = a.itemCount
          bValue = b.itemCount
          break
        default:
          aValue = a.totalValue
          bValue = b.totalValue
      }

      return sortOrder === 'asc' ? aValue - bValue : bValue - aValue
    })

    return filtered
  }, [
    customerSummaries,
    debouncedSearchTerm,
    selectedCustomer,
    sortBy,
    sortOrder
  ])

  const formatCurrency = (amount: number) => {
    // Amount is in Toman
    return new Intl.NumberFormat('fa-IR', {
      minimumFractionDigits: 0
    }).format(amount)
  }

  const formatWeight = (weight: number, unit: string = 'GRAM') => {
    const unitMap: Record<string, string> = {
      GRAM: 'گرم',
      PIECE: 'عدد',
      MESGHAL: 'مثقال'
    }
    return `${weight.toLocaleString('fa-IR')} ${unitMap[unit] || 'گرم'}`
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">موجودی مشتریان</h2>
          <p className="text-muted-foreground">
            نمایش موجودی وزنی و ارزش تقریبی طلا برای هر مشتری
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-sm">
            {filteredSummaries.length} مشتری
          </Badge>
          {globalStats.debtorsCount > 0 && (
            <Badge
              variant="outline"
              className="border-red-300 text-sm text-red-700"
            >
              {globalStats.debtorsCount.toLocaleString('fa-IR')} مشتری بدهکار
              وزنی
            </Badge>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card className="p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          <div className="space-y-2">
            <Label htmlFor="search">جستجو</Label>
            <div className="relative">
              <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 transform text-muted-foreground" />
              <Input
                id="search"
                placeholder="نام یا شماره تلفن..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pr-10"
              />
            </div>
          </div>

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
                {customers.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {`${customer.firstName || ''} ${customer.lastName || ''}`.trim() ||
                      customer.phone}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="sort-by">مرتب‌سازی بر اساس</Label>
            <Select
              value={sortBy}
              onValueChange={(value: any) => setSortBy(value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="value">ارزش کل</SelectItem>
                <SelectItem value="weight">وزن کل</SelectItem>
                <SelectItem value="items">تعداد محصولات</SelectItem>
                <SelectItem value="name">نام</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="sort-order">ترتیب</Label>
            <Select
              value={sortOrder}
              onValueChange={(value: any) => setSortOrder(value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="desc">نزولی</SelectItem>
                <SelectItem value="asc">صعودی</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>وضعیت موجودی وزنی</Label>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={balanceFilter === 'ALL' ? 'default' : 'outline'}
                onClick={() => setBalanceFilter('ALL')}
              >
                همه
              </Button>
              <Button
                type="button"
                size="sm"
                variant={balanceFilter === 'POSITIVE' ? 'default' : 'outline'}
                onClick={() => setBalanceFilter('POSITIVE')}
              >
                فقط دارای دارایی
              </Button>
              <Button
                type="button"
                size="sm"
                variant={balanceFilter === 'NEGATIVE' ? 'default' : 'outline'}
                onClick={() => setBalanceFilter('NEGATIVE')}
              >
                فقط بدهکار وزنی
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Customer Inventory List */}
      <div className="space-y-4">
        {filteredSummaries.length === 0 ? (
          <Card className="p-8 text-center">
            <div className="mb-4 text-4xl">📦</div>
            <h3 className="mb-2 text-lg font-semibold">هیچ موجودی یافت نشد</h3>
            <p className="text-muted-foreground">
              {searchTerm
                ? 'با فیلترهای اعمال شده هیچ موجودی یافت نشد'
                : 'هیچ مشتری دارای موجودی نیست'}
            </p>
          </Card>
        ) : (
          filteredSummaries.map((summary) => (
            <Card
              key={summary.id}
              className="p-6 transition-shadow hover:shadow-lg"
            >
              <Tabs defaultValue="summary" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="summary">خلاصه</TabsTrigger>
                  <TabsTrigger value="details">جزئیات محصولات</TabsTrigger>
                </TabsList>

                <TabsContent value="summary" className="mt-4">
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-primary/10 p-2">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{summary.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {summary.phone}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs">
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/admin/customers/${summary.id}`}>
                              پروفایل مشتری
                            </Link>
                          </Button>
                          <Button asChild variant="outline" size="sm">
                            <Link
                              href={`/admin/transactions?userId=${summary.id}`}
                            >
                              تراکنش‌ها
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-emerald-100 p-2">
                        <DollarSign className="h-5 w-5 text-emerald-600" />
                      </div>
                      <div>
                        {(() => {
                          const isNegative = summary.totalValue < 0
                          const absValue = Math.abs(summary.totalValue)
                          return (
                            <>
                              <p
                                className={`font-medium ${isNegative ? 'text-red-600' : 'text-emerald-600'}`}
                              >
                                {formatCurrency(absValue)}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {isNegative
                                  ? 'ارزش خالص بدهی (تقریبی)'
                                  : 'ارزش خالص دارایی (تقریبی)'}
                              </p>
                            </>
                          )
                        })()}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-blue-100 p-2">
                        <Package className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        {(() => {
                          const isNegative = summary.totalWeight < 0
                          const absWeight = Math.abs(summary.totalWeight)
                          return (
                            <>
                              <p
                                className={`font-medium ${isNegative ? 'text-red-600' : 'text-blue-600'}`}
                              >
                                {formatWeight(absWeight)}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {isNegative
                                  ? 'خالص بدهی وزنی'
                                  : 'خالص وزن دارایی'}
                              </p>
                            </>
                          )
                        })()}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-amber-100 p-2">
                        <TrendingUp className="h-5 w-5 text-amber-600" />
                      </div>
                      <div>
                        <p className="font-medium text-amber-600">
                          {summary.itemCount}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          تعداد محصولات
                        </p>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="details" className="mt-4">
                  <div className="space-y-3">
                    <h4 className="text-lg font-medium">محصولات موجود</h4>
                    {summary.products.length === 0 ? (
                      <p className="py-4 text-center text-muted-foreground">
                        هیچ محصولی موجود نیست
                      </p>
                    ) : (
                      <div className="grid gap-3">
                        {summary.products.map((product, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between rounded-lg bg-muted/50 p-3"
                          >
                            <div className="flex items-center gap-3">
                              <div className="rounded bg-primary/10 p-2">
                                <Package className="h-4 w-4 text-primary" />
                              </div>
                              <div>
                                <p className="font-medium">
                                  {product.productName}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  {product.productSymbol} •{' '}
                                  {formatWeight(
                                    Math.abs(product.quantity),
                                    product.productUnit
                                  )}{' '}
                                  {product.quantity < 0 && (
                                    <span className="text-red-600 dark:text-red-400">
                                      (بدهی)
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                            <div className="text-left">
                              <p
                                className={`font-medium ${product.quantity < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}
                              >
                                {formatCurrency(Math.abs(product.value))}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {product.quantity < 0
                                  ? 'ارزش بدهی (تقریبی)'
                                  : 'ارزش'}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
