# چک‌لیست نهایی پیش از لانچ — صحت منطق مالی

> هدف: اطمینان ۱۰۰٪ از صحت محاسبات موجودی و عدم وجود race condition در تراکنش‌های مالی.

---

## قبل از شروع

- [ ] دیتابیس را بکاپ بگیر (`pg_dump`)
- [ ] لاگ‌های سرور را فعال کن (level=debug)
- [ ] یک کاربر تست با موجودی مشخص بساز
- [ ] لاگ‌های مربوط به `financial_mutation` را جداگانه مانیتور کن
- [ ] `tests/finance/concurrency-financial-locks.test.ts` را یکبار اجرا کن

```bash
npx jest --testPathPattern=tests/finance/concurrency-financial-locks --testEnvironment=node
```

---

## ۱. سناریوی واریز (Deposit)

| مرحله | شرح | نتیجه مورد انتظار |
|-------|------|-------------------|
| ۱.۱ | یک درخواست واریز جدید به‌عنوان کاربر ایجاد کن | وضعیت: `PENDING` |
| ۱.۲ | در پنل ادمین، درخواست را تأیید کن | وضعیت: `CONFIRMED`، یک رکورد `DEPOSIT` در `transactions` ایجاد شود |
| ۱.۳ | موجودی کاربر را در پنل ادمین چک کن | موجودی نقدی = مبلغ واریز (تقسیم بر ۱۰) |
| ۱.۴ | دکمه تأیید را دوباره برای همان درخواست بزن | خطای idempotency برگردد، تراکنش تکراری ایجاد نشود |

**نشانه‌های خطر:**
- [ ] اگر دو رکورد `DEPOSIT` برای یک درخواست ایجاد شد → **مشکل idempotency**
- [ ] اگر موجودی بعد از تأیید تغییر نکرد → **لاگ را چک کن**

---

## ۲. سناریوی معامله (Trade)

| مرحله | شرح | نتیجه مورد انتظار |
|-------|------|-------------------|
| ۲.۱ | یک درخواست خرید (BUY) ایجاد کن | وضعیت: `PENDING` |
| ۲.۲ | موجودی قبل از تأیید را ثبت کن | `balance_before` |
| ۲.۳ | درخواست را در پنل ادمین تأیید کن | وضعیت: `EXECUTED` |
| ۲.۴ | موجودی بعد از تأیید را چک کن | یک رکورد `TRADE` در `transactions`، و موجودی = `balance_before - (قیمت × مقدار)` |
| ۲.۵ | یک درخواست فروش (SELL) با همین روش تست کن | موجودی = `balance_before + (قیمت × مقدار)` |

**نشانه‌های خطر:**
- [ ] اگر بعد از BUY موجودی کاهش پیدا نکرد → **تراکنش ثبت نشده**
- [ ] اگر رکورد `trades` وضعیتش `PENDING` ماند → **اپدیت نشده**

---

## ۳. سناریوی برداشت (Withdrawal)

| مرحله | شرح | نتیجه مورد انتظار |
|-------|------|-------------------|
| ۳.۱ | یک برداشت با مبلغ کمتر از موجودی ایجاد کن | وضعیت: `PENDING` |
| ۳.۲ | موجودی قبل از تأیید را ثبت کن | `balance_before` |
| ۳.۳ | درخواست را تأیید کن | وضعیت: `APPROVED` |
| ۳.۴ | موجودی بعد از تأیید را چک کن | موجودی = `balance_before - مبلغ برداشت` |
| ۳.۵ | یک برداشت با مبلغ بیشتر از موجودی ایجاد و تأیید کن | خطای `INSUFFICIENT_FUNDS` برگردد |
| ۳.۶ | دکمه تأیید را دوباره برای همان درخواست بزن | idempotency — خطا یا success با وضعیت فعلی |

**نشانه‌های خطر:**
- [ ] اگر موجودی بعد از برداشت منفی شد (بدون وجود SELL یا واریز بعدی) → **مشکل در محاسبه balance**
- [ ] اگر دو برداشت هم‌زمان باعث شد مجموع برداشت > موجودی شود → **مشکل در advisory lock**
- [ ] اگر خطای `INSUFFICIENT_FUNDS` برای برداشت مجاز رخ داد → **مشکل در محاسبه balance**

---

## ۴. سناریوی هم‌زمانی (Concurrency) — حیاتی

### ۴.۱. دو برداشت هم‌زمان برای یک کاربر

- [ ] یک کاربر با موجودی ۱۰۰,۰۰۰ تومان بساز
- [ ] دو درخواست برداشت ۶۰,۰۰۰ و ۶۰,۰۰۰ تومان ایجاد کن
- [ ] هر دو را تقریباً هم‌زمان تأیید کن (با دو تب یا دو ترمینال)

> انتظار: اولی موفق، دومی با خطای `INSUFFICIENT_FUNDS` رد شود. مجموع برداشت قطعاً ≤ ۱۰۰,۰۰۰.

**تست خودکار:** تست `should prevent double-spend when two withdrawals exceed balance`

### ۴.۲. معامله و برداشت هم‌زمان برای یک کاربر

- [ ] یک کاربر با موجودی ۱۰۰,۰۰۰ تومان بساز
- [ ] یک درخواست خرید (BUY) به ارزش ۵۰,۰۰۰ و یک برداشت ۶۰,۰۰۰ ایجاد کن
- [ ] هر دو را هم‌زمان تأیید کن

> انتظار: ترتیب اجرا ممکن است فرق کند، اما موجودی نهایی همواره ۱۰۰,۰۰۰ - برداشت (در صورت موفقیت) - خرید است. عدم وجود race condition.

**تست خودکار:** تست `should maintain balance consistency when trade and withdrawal race`

**نشانه‌های خطر (برای هر دو سناریو):**
- [ ] هر دو تراکنش موفق شدند در حالی که مجموع از موجودی بیشتر بود → **DOUBLE-SPEND | بحرانی**
- [ ] خطایی غیر از `INSUFFICIENT_FUNDS` برگشت → **لاگ را چک کن**
- [ ] Exception/NPE در لاگ → **مشکل در کد**

---

## ۵. بررسی دیتابیس (دستی)

برای تک تک کاربران تست، این کوئری‌ها را اجرا کن:

```sql
-- جمع تمام DEPOSIT ها (به ریال، تقسیم بر ۱۰ برای تومان)
SELECT COALESCE(SUM(amount), 0) / 10 AS total_deposits_toman
FROM transactions
WHERE "userId" = '<USER_ID>' AND type = 'DEPOSIT';

-- جمع تمام WITHDRAWAL ها
SELECT COALESCE(SUM(amount), 0) / 10 AS total_withdrawals_toman
FROM transactions
WHERE "userId" = '<USER_ID>' AND type = 'WITHDRAWAL';

-- جمع EXECUTED BUY trades (قیمت × مقدار)
SELECT COALESCE(SUM(price * quantity), 0) AS total_buy_toman
FROM trades
WHERE "userId" = '<USER_ID>' AND status = 'EXECUTED' AND side = 'BUY';

-- جمع EXECUTED SELL trades
SELECT COALESCE(SUM(price * quantity), 0) AS total_sell_toman
FROM trades
WHERE "userId" = '<USER_ID>' AND status = 'EXECUTED' AND side = 'SELL';
```

محاسبه دستی موجودی:
```
balance = total_deposits - total_withdrawals - total_buy + total_sell
```

- [ ] نتیجه کوئری با عدد نمایش داده شده در پنل ادمین مطابقت دارد

---

## ۶. بررسی لاگ‌ها

### financial_mutation

در لاگ به دنبال خطوط زیر بگرد:

```
financial_mutation  type=withdrawal_approved  userId=...  adminId=...  withdrawalId=...  amount=...
financial_mutation  type=trade_approved        userId=...  adminId=...  tradeId=...       amount=...
```

- [ ] تعداد لاگ‌ها با تعداد تأییدهای موفق مطابقت دارد
- [ ] هیچ `financial_mutation` برای تراکنش ناموفق وجود ندارد

### خطاهای لاگ

- [ ] جستجو برای `"Failed to approve withdrawal atomically"` یا `"Failed to approve trade atomically"`
- [ ] جستجو برای `"error"` یا `"exception"` در بازه زمانی تست

---

## ۷. بررسی نهایی پیش از لانچ

- [ ] تمام تست‌های واحد و یکپارچه‌سازی اجرا و سبز شدند:

```bash
npx jest --testPathPattern=tests/finance --testEnvironment=node
npx jest --testPathPattern=tests/integration --testEnvironment=node
```

- [ ] تست‌های همزمانی (فایل `concurrency-financial-locks.test.ts`) اجرا و سبز شد
- [ ] لاگ‌های `financial_mutation` برای همه تراکنش‌های تست ثبت شده
- [ ] خطایی در لاگ‌ها وجود ندارد
- [ ] موجودی یک کاربر تست با محاسبه دستی (SQL) مطابقت دارد
- [ ] دکمه تأیید تکراری باعث تراکنش تکراری نمی‌شود (idempotency)

---

## علائم هشدار قرمز (Red Flags)

اگر هر یک از موارد زیر را دیدی، **لانچ نکن**:

| علامت | مشکل احتمالی |
|--------|-------------|
| موجودی کاربر منفی شد بدون دلیل | باگ در محاسبه balance |
| دو برداشت هم‌زمان هر دو موفق شدند و مجموع > موجودی | Double-spend! کانکارنسی کرش |
| لاگ `financial_mutation` برای تراکنشی که در دیتابیس نیست | False-positive audit log |
| API خطای ۵۰۰ برگرداند | Exception handling مشکل دارد |
| بعد از تأیید trade، موجودی تغییری نکرد | Trade transaction ثبت نشده |
| `processedAt` مقدار null دارد با اینکه status changed شده | باگ در idempotency |
