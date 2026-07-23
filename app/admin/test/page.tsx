'use client'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default function AdminTestPage() {
  return (
    <main className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">تست پنل ادمین</h1>
      </div>

      <Card className="p-6">
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">صفحه تست</h2>
          <p className="text-muted-foreground">
            اگر این صفحه را می‌بینید، پنل ادمین کار می‌کند.
          </p>
          <Button onClick={() => (window.location.href = '/admin')}>
            بازگشت به داشبورد
          </Button>
        </div>
      </Card>
    </main>
  )
}
