# پلن پیاده‌سازی: سیستم خرید اعتباری با قابلیت سوئیچ

## مرحله 1: اضافه کردن تنظیمات به دیتابیس

### تغییرات Schema
```prisma
model SiteSettings {
  // ... فیلدهای موجود
  
  // ✅ تنظیم جدید
  enableCashPurchaseMode Boolean @default(false)
  // false = فقط اعتباری (پیش‌فرض)
  // true = هر دو (نقدی و اعتباری)
}
```

**سطح سختی:** 🟢 آسان  
**زمان:** 5 دقیقه  
**ریسک:** صفر (فقط اضافه میشه)

---

## مرحله 2: تغییر UI (فرانت‌اند)

### فایل: `components/trading/buy-sell-form.tsx`

```typescript
// 1. خوندن تنظیمات
const cashModeEnabled = settings?.enableCashPurchaseMode ?? false

// 2. اگه غیرفعال بود:
if (!cashModeEnabled) {
  // هیچ دکمه انتخاب نقدی/اعتباری نشون نده
  // هیچ validation موجودی نقدی نکن
  // مستقیم submit کن
}

// 3. اگه فعال بود:
if (cashModeEnabled) {
  // دکمه‌های نقدی/اعتباری نشون بده
  // validation موجودی نقدی انجام بده
}
```

**سطح سختی:** 🟡 متوسط  
**زمان:** 30 دقیقه  
**ریسک:** کم (کد موجود رو refactor می‌کنیم)

---

## مرحله 3: تغییر Backend (API)

### فایل: `app/api/trade/route.ts`

```typescript
// خوندن تنظیمات
const settings = await prisma.siteSettings.findUnique({
  where: { id: 'singleton' }
})

const cashModeEnabled = settings?.enableCashPurchaseMode ?? false

// اگه خرید نقدی فعال بود و کاربر نقدی انتخاب کرده
if (cashModeEnabled && settlementMode === 'CASH') {
  // چک کن پول کافی داره
  const currentBalance = await getCashBalance(userId)
  const totalAmount = price * quantity
  
  if (currentBalance < totalAmount) {
    throw new ValidationError('موجودی نقدی کافی نیست')
  }
}

// بقیه کد بدون تغییر...
```

**سطح سختی:** 🟢 آسان  
**زمان:** 15 دقیقه  
**ریسک:** کم (فقط یک if اضافه میشه)

---

## مرحله 4: صفحه تنظیمات ادمین

### فایل جدید: `app/admin/settings/trade/page.tsx`

```typescript
<Switch
  checked={settings.enableCashPurchaseMode}
  onCheckedChange={async (checked) => {
    await updateSettings({ enableCashPurchaseMode: checked })
  }}
  label="فعال‌سازی حالت خرید نقدی"
  description="اگه فعال باشه، مشتریان می‌تونن بین خرید نقدی و اعتباری انتخاب کنن"
/>
```

**سطح سختی:** 🟢 آسان  
**زمان:** 20 دقیقه  
**ریسک:** صفر

---

## مرحله 5: Migration و تست

### Migration دیتابیس
```bash
npx prisma migrate dev --name add-cash-purchase-setting
```

### تست‌های لازم:
- ✅ با تنظیم غیرفعال: فقط اعتباری کار کنه
- ✅ با تنظیم فعال: هر دو گزینه کار کنن
- ✅ validation نقدی درست کار کنه

**سطح سختی:** 🟢 آسان  
**زمان:** 15 دقیقه

---

## خلاصه زمان‌بندی

| مرحله | زمان | سختی |
|-------|------|------|
| Schema | 5 دقیقه | 🟢 |
| UI | 30 دقیقه | 🟡 |
| Backend | 15 دقیقه | 🟢 |
| صفحه تنظیمات | 20 دقیقه | 🟢 |
| Migration + Test | 15 دقیقه | 🟢 |
| **جمع** | **~1.5 ساعت** | **🟢 آسان** |

---

## مزایا و معایب

### ✅ مزایا:
1. **سادگی**: پیش‌فرض خیلی ساده‌ست
2. **انعطاف**: در آینده میشه تغییر داد
3. **Backward Compatible**: کد قبلی خراب نمیشه
4. **تست‌پذیری**: راحت میشه تست کرد
5. **Performance**: تأثیری روی سرعت نداره

### ⚠️ معایب:
1. **پیچیدگی منطقی**: یه if اضافه میشه (خیلی جزئی)
2. **نگهداری**: باید دو حالت رو نگه داری

---

## توصیه نهایی

**اگه الان مطمئنی فقط اعتباری می‌خوای:**
- بذار همین الان باشه
- اگه روزی احتیاج شد، 1.5 ساعت وقت بذار پیاده‌سازی کن

**اگه احتمال داره آینده بخوای:**
- الان پیاده‌سازی کن (1.5 ساعت)
- آینده دردسر نداره
