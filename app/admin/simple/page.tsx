export default function AdminSimplePage() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">صفحه ساده ادمین</h1>
      <p className="mt-4">اگر این صفحه را می‌بینید، پنل ادمین کار می‌کند.</p>
      <div className="mt-4 space-x-4">
        <a href="/test" className="text-blue-600 underline">
          صفحه تست
        </a>
        <a href="/admin" className="text-blue-600 underline">
          داشبورد ادمین
        </a>
      </div>
    </div>
  )
}
