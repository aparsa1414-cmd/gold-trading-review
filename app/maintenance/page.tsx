export default function MaintenancePage() {
  return (
    <div dir="rtl" className="flex min-h-screen items-center justify-center bg-gradient-to-b from-gray-50 to-gray-100 p-4">
      <div className="w-full max-w-md text-center">
        <div className="mb-8">
          <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-amber-100">
            <svg
              className="h-12 w-12 text-amber-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M11.42 15.17l-5.645 3.254a1 1 0 01-1.498-.894V6.47a1 1 0 011.498-.894l5.645 3.254a1 1 0 010 1.788l-5.645 3.255zm7.16 0l-5.645 3.254a1 1 0 01-1.498-.894V6.47a1 1 0 011.498-.894l5.645 3.254a1 1 0 010 1.788l-5.645 3.255z"
              />
            </svg>
          </div>
          <h1 className="mb-3 text-2xl font-bold text-gray-900">
            سامانه در حال تعمیرات است
          </h1>
          <div className="space-y-2">
            <p className="text-gray-600">
              سامانه معاملات طلا در حال حاضر به دلیل انجام تعمیرات و به‌روزرسانی موقتاً در دسترس نیست.
            </p>
            <p className="text-gray-500">
              لطفاً چند دقیقه دیگر مراجعه فرمایید.
            </p>
          </div>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-800">
            از صبر و شکیبایی شما سپاسگزاریم
          </p>
        </div>
      </div>
    </div>
  )
}
