# خلاصه پیاده‌سازی: سیستم خرید اعتباری با قابلیت سوئیچ

## ✅ تغییرات انجام شده

### 1. Schema Database (prisma/schema.prisma)
- ✅ اضافه شد: فیلد `enableCashPurchaseMode` به جدول `SiteSettings`
- پیش‌فرض: `false` (فقط اعتباری)

### 2. Types و Settings (lib/settings.ts)
- ✅ اضافه شد: فیلد `enableCashPurchaseMode` به type `PlatformSettings`
- ✅ به‌روز شد: توابع `getSettings()` و `updateSettings()`

### 3. Frontend - فرم خرید/فروش (components/trading/buy-sell-form.tsx)
- ✅ تغییر: دکمه‌های نقدی/اعتباری فقط وقتی `cashModeEnabled === true` نمایش داده می‌شوند
- ✅ تغییر: Validation موجودی نقدی فقط در صورت فعال بودن cash mode اعمال می‌شود
- ✅ تغییر: پیش‌فرض حالت خرید: `CREDIT` (اعتباری)
- ✅ تغییر: `settlementMode` فقط در صورت فعال بودن cash mode به API ارسال می‌شود

### 4. Frontend - کارت‌های محصول (components/dashboard/optimized-product-cards.tsx)
- ✅ تغییر: دکمه‌های نقدی/اعتباری conditional شدند
- ✅ تغییر: Validation موجودی نقدی conditional شد
- ✅ تغییر: پیام confirmation conditional شد
- ✅ تغییر: ارسال `settlementMode` به API conditional شد

### 5. Backend - API خرید (app/api/trade/route.ts)
- ✅ اضافه شد: خواندن تنظیمات `enableCashPurchaseMode`
- ✅ اضافه شد: Validation موجودی نقدی در Backend (فقط در صورت فعال بودن cash mode)
- ✅ امنیت: حالا Backend هم چک می‌کنه پول کافیه یا نه

### 6. Migration (prisma/migrations/)
- ✅ ایجاد شد: Migration برای اضافه کردن فیلد جدید

---

## 🚀 دستورات اجرا

### مرحله 1: اعمال Migration

```bash
npx prisma migrate dev --name add_cash_purchase_mode_setting
```

یا اگه migration ساخته شده رو می‌خوای اعمال کنی:

```bash
npx prisma migrate deploy
```

### مرحله 2: Generate Prisma Client

```bash
npx prisma generate
```

### مرحله 3: بیلد کردن پروژه

```bash
npm run build
```

یا برای development:

```bash
npm run dev
```

---

## 🎯 رفتار سیستم

### حالت پیش‌فرض (enableCashPurchaseMode = false)

```
✅ فقط خرید اعتباری
✅ هیچ دکمه‌ای برای انتخاب نقدی/اعتباری نیست
✅ هیچ validation موجودی نقدی نیست
✅ UI ساده و تمیز
✅ مشتری فقط یه دکمه "خرید" می‌بینه
```

### حالت فعال (enableCashPurchaseMode = true)

```
✅ دو دکمه: "خرید نقدی" و "خرید اعتباری"
✅ برای خرید نقدی: موجودی چک میشه (هم Frontend هم Backend)
✅ برای خرید اعتباری: بدون چک، مستقیم ثبت میشه
✅ توضیحات کامل برای مشتری
```

---

## ⚙️ تنظیمات (برای فعال‌سازی)

### راه 1: از دیتابیس مستقیم

```sql
UPDATE site_settings 
SET "enableCashPurchaseMode" = true 
WHERE id = 'singleton';
```

### راه 2: از API تنظیمات (بعداً صفحه ادمین اضافه می‌شه)

```javascript
// در آینده از پنل ادمین
await updateSettings({
  enableCashPurchaseMode: true
})
```

---

## 📝 تست‌های پیشنهادی

### تست 1: حالت پیش‌فرض (اعتباری محض)
1. مطمئن شو `enableCashPurchaseMode = false`
2. برو صفحه خرید
3. بررسی کن: فقط یه دکمه "خرید" هست
4. خرید کن بدون موجودی
5. باید بدون مشکل ثبت بشه

### تست 2: فعال‌سازی حالت نقدی
1. در دیتابیس: `enableCashPurchaseMode = true`
2. Refresh صفحه
3. بررسی کن: دو دکمه نقدی/اعتباری هست
4. انتخاب "خرید نقدی" بدون موجودی
5. باید ارور بگیری

### تست 3: خرید نقدی با موجودی کافی
1. `enableCashPurchaseMode = true`
2. واریز انجام بده
3. خرید نقدی کن
4. باید بدون مشکل ثبت بشه

### تست 4: خرید اعتباری با حالت فعال
1. `enableCashPurchaseMode = true`
2. انتخاب "خرید اعتباری"
3. خرید کن بدون موجودی
4. باید بدون مشکل ثبت بشه

---

## 🔐 امنیت

### قبل:
❌ فقط Frontend چک می‌کرد
❌ میشد با دستکاری request دور زد

### بعد:
✅ Backend هم چک می‌کنه
✅ اگه `cashModeEnabled && settlementMode === 'CASH'`
✅ موجودی کاربر باید کافی باشه
✅ امن در برابر دستکاری

---

## 📊 خلاصه فایل‌های تغییر یافته

```
✅ prisma/schema.prisma (1 فیلد اضافه)
✅ lib/settings.ts (3 تغییر)
✅ components/trading/buy-sell-form.tsx (5 تغییر)
✅ components/dashboard/optimized-product-cards.tsx (5 تغییر)
✅ app/api/trade/route.ts (1 validation اضافه)
✅ prisma/migrations/.../migration.sql (جدید)
```

**جمع**: 6 فایل تغییر + 1 فایل جدید

---

## ✨ نتیجه

الان سیستمت:
1. ✅ **پیش‌فرض**: فقط اعتباری (ساده، بدون پیچیدگی)
2. ✅ **قابلیت سوئیچ**: با یه تنظیم میشه نقدی رو فعال کرد
3. ✅ **امن**: Backend هم چک می‌کنه
4. ✅ **انعطاف‌پذیر**: در آینده راحت میشه تغییر داد

🎉 **تمام!**
