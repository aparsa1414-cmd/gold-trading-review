# sonnet 4.6 گزارش بررسی تنظیمات پنل ادمین

## فیلدهای موجود در Schema (SiteSettings):

1. ✅ **siteName** - دارای UI
2. ❌ **maintenanceMode** - فاقد UI
3. ✅ **loginBackgroundUrl** - دارای UI (آپلود تصویر)
4. ✅ **buyFormDesign** - دارای UI
5. ❌ **debtCalculationMode** - دارای API جداگانه اما در صفحه اصلی تنظیمات UI ندارد
6. ✅ **customerDashboardSections** - دارای UI کامل
7. ✅ **misqalConversionEnabled** - دارای UI
8. ✅ **misqalToGramFactor** - دارای UI
9. ✅ **enableCashPurchaseMode** - دارای UI
10. ✅ **tradeExpiryMinutes** - دارای UI (فیلدهای قدیمی)
11. ✅ **showExpiredInAdmin** - دارای UI
12. ✅ **showExpiredToCustomer** - دارای UI
13. ✅ **autoDeleteAfterHours** - دارای UI
14. ✅ **tradeRequestExpiryMinutes** - دارای UI (فیلدهای v2)
15. ✅ **showExpiredRequestsInAdmin** - دارای UI
16. ✅ **showExpiredRequestsToCustomer** - دارای UI
17. ✅ **autoDeleteExpiredRequests** - دارای UI
18. ✅ **expiredRequestRetentionHours** - دارای UI

## فیلدهای موجود در PlatformSettings Type:

1. ✅ **publicSiteName** - دارای UI
2. ✅ **internalSiteName** - دارای UI
3. ✅ **logoUrl** - دارای UI (آپلود)
4. ✅ **headerLogoUrl** - دارای UI (آپلود)
5. ✅ **primaryColor** - دارای UI
6. ✅ **secondaryColor** - دارای UI
7. ✅ **invoiceHeaderTitle** - دارای UI
8. ❌ **smsConfig** - دارای صفحه جداگانه (/admin/settings/sms) ✅
9. ❌ **fraudConfig** - فاقد UI کامل
10. ❌ **reconConfig** - فاقد UI کامل

---

## موارد فاقد UI یا UI ناقص:

### 1. **maintenanceMode** (حالت تعمیر و نگهداری) ❌
- **وضعیت**: موجود در Schema، فاقد UI
- **کاربرد**: غیرفعال کردن موقت سایت برای تعمیرات
- **اولویت**: متوسط
- **پیشنهاد**: افزودن یک سوئیچ در صفحه تنظیمات اصلی

### 2. **debtCalculationMode** (روش محاسبه بدهی) ⚠️
- **وضعیت**: دارای API جداگانه (/api/admin/settings/debt-mode)
- **مشکل**: UI در صفحه اصلی تنظیمات وجود دارد اما احتمالاً به‌درستی کار نمی‌کند
- **گزینه‌ها**: FROZEN_SUM, MARK_TO_MARKET
- **اولویت**: بالا (مالی)
- **پیشنهاد**: بررسی و تست عملکرد UI موجود

### 3. **fraudConfig** (تنظیمات تشخیص تقلب) ❌
- **وضعیت**: فقط در Type تعریف شده، UI ندارد
- **کاربرد احتمالی**: 
  - محدودیت تعداد تراکنش در زمان مشخص
  - آستانه مبالغ مشکوک
  - IP blacklist/whitelist
  - الگوهای رفتار مشکوک
- **اولویت**: متوسط
- **پیشنهاد**: طراحی صفحه جداگانه /admin/settings/fraud

### 4. **reconConfig** (تنظیمات reconciliation/تطبیق) ❌
- **وضعیت**: فقط در Type تعریف شده، UI ندارد
- **کاربرد احتمالی**:
  - تنظیمات تطبیق خودکار تراکنش‌ها
  - زمان‌بندی reconciliation
  - آستانه‌های اختلاف مجاز
- **اولویت**: پایین
- **پیشنهاد**: طراحی صفحه جداگانه /admin/settings/reconciliation

---

## APIهای موجود بدون UI مناسب:

1. ✅ **SMS Settings** - دارای صفحه جداگانه کامل
2. ❌ **Fraud Detection** - API وجود ندارد، Type فقط placeholder
3. ❌ **Reconciliation** - API وجود ندارد، Type فقط placeholder

---

## نتیجه‌گیری:

### موارد فاقد UI:
1. **maintenanceMode** - نیاز به یک سوئیچ ساده
2. **fraudConfig** - نیاز به طراحی کامل UI + API
3. **reconConfig** - نیاز به طراحی کامل UI + API

### موارد نیازمند بررسی:
1. **debtCalculationMode** - UI موجود است اما باید تست شود

### اولویت پیاده‌سازی:
1. 🔴 **بالا**: maintenanceMode (ساده و کاربردی)
2. 🟡 **متوسط**: fraudConfig (امنیتی و مهم)
3. 🟢 **پایین**: reconConfig (پیشرفته، نیاز کمتر)
--------------------------------------------
-----------------------------------------------
# deepseek flash 4.5 گزارش بررسی تنظیمات پنل ادمین
📋 تنظیمات موجود در دیتابیس (SiteSettings)
تنظیماتی که UI ندارند:
فیلد	نوع	توضیح
maintenanceMode	Boolean	فقط API سریع دارد، در صفحه تنظیمات هیچ UI ندارد
siteName	String	فیلد قدیمی/legacy - توسط UI آپدیت نمی‌شود
tradeExpiryMinutes (v1)	Int	جایگزین شده با v2 ولی هنوز کد از آن استفاده می‌کند
showExpiredInAdmin (v1)	Boolean	جایگزین شده با v2 ولی کد از آن استفاده می‌کند
showExpiredToCustomer (v1)	Boolean	جایگزین شده با v2 ولی کد از آن استفاده می‌کند
autoDeleteAfterHours (v1)	Int	جایگزین شده با v2 ولی کد از آن استفاده می‌کند
تنظیماتی که UI دارند ولی مشکل دارند:
فیلد	نوع مشکل
debtCalculationMode	خطر Desync: از طریق API جداگانه (/api/admin/settings/debt-mode) ذخیره/خوانده می‌شود و مستقیماً دیتابیس را آپدیت می‌کند. اما getSettings()/updateSettings() این فیلد را در کش Redis نادیده می‌گیرد. بنابراین اگر کد دیگری getSettings() را بخواند، مقدار debtCalculationMode را نخواهد داشت.
مهم‌ترین باگ - Desync بین v1 و v2 تنظیمات انقضا:
UI فقط فیلدهای v2 را ذخیره می‌کند (tradeRequestExpiryMinutes, showExpiredRequestsInAdmin, ...) اما کدهای زیر از فیلد v1 (tradeExpiryMinutes) استفاده می‌کنند و از v2 خبر ندارند:

lib/admin-requests.ts:188 - فیلتر معاملات过期 در پنل ادمین
lib/dashboard-data.ts:103,128,131 - فیلتر در داشبورد مشتری
app/api/pending/route.ts:205,229,232 - API درخواست‌های در انتظار
app/api/admin/requests/[id]/route.ts:340 - تایید/رد معامله
lib/cleanup-expired-requests.ts:37,159 - پاکسازی خودکار
نتیجه: تغییر مدت اعتبار معاملات از UI روی این بخش‌ها اثری ندارد چون UI فقط v2 را ست می‌کند ولی این کدها v1 را می‌خوانند.

تنظیمات Redis-only که UI ندارند:
فیلد	توضیح
reconConfig	در app/api/admin/reconciliation/close/route.ts استفاده می‌شود ولی هیچ صفحه تنظیماتی برای آن وجود ندارد
سایر مشکلات:
PlatformSettings (model دوم در Prisma) - جدول platform_settings در دیتابیس وجود دارد ولی هیچ کدی از آن استفاده نمی‌کند (dead code/table)
"سایر" Card در صفحه تنظیمات (خط 743-748) - Placeholder خالی با متن "در مرحله بعد افزوده می‌شود"
تنظیمات publicSiteName/internalSiteName فیلد legacy siteName را در دیتابیس آپدیت نمی‌کنند
----------------------------------------------------------
# nemorton 3 ultra گزارش بررسی تنظیمات پنل ادمین

گزارش کامل بررسی تنظیمات پنل ادمین
۱. تنظیماتی که در دیتابیس (SiteSettings) و کد وجود دارند
تنظیم	فیلد دیتابیس	نوع	پیش‌فرض
نام سایت (قدیمی)	siteName	String	"Gold Trading"
حالت تعمیرات	maintenanceMode	Boolean	false
تصویر پس‌زمینه ورود	loginBackgroundUrl	String?	-
طرح فرم خرید/فروش	buyFormDesign	String	"design2"
حالت محاسبه بدهی	debtCalculationMode	String	"FROZEN_SUM"
بخش‌های داشبورد مشتری	customerDashboardSections	Json	(مشاهده زیر)
تبدیل مثقال به گرم	misqalConversionEnabled	Boolean	false
ضریب تبدیل مثقال	misqalToGramFactor	Decimal	4.6080
حالت خرید نقدی	enableCashPurchaseMode	Boolean	false
تنظیمات انقضا v1	tradeExpiryMinutes	Int	5
نمایش منقضی در ادمین v1	showExpiredInAdmin	Boolean	false
نمایش منقضی به مشتری v1	showExpiredToCustomer	Boolean	false
حذف خودکار بعد از ساعت v1	autoDeleteAfterHours	Int	24
تنظیمات انقضا v2	tradeRequestExpiryMinutes	Int	5
نمایش منقضی در ادمین v2	showExpiredRequestsInAdmin	Boolean	true
نمایش منقضی به مشتری v2	showExpiredRequestsToCustomer	Boolean	true
حذف خودکار منقضی v2	autoDeleteExpiredRequests	Boolean	true
نگهداری قبل از حذف v2	expiredRequestRetentionHours	Int	24
بخش‌های داشبورد مشتری (customerDashboardSections):

overview - خلاصه وضعیت مالی
descriptions - متن راهنما
products - محصولات قابل معامله
pending - درخواست‌های در انتظار
invoiceCard - کارت صورتحساب
transactionsLink - لینک موجودی و گزارش
inventory - موجودی تفکیکی طلا
۲. تنظیماتی که UI دارند و کار می‌کنند ✅
دسته	تنظیمات	صفحه	API
برندینگ	نام بیرون سایت، نام داخل سایت، لوگو، لوگوی هدر، تصویر پس‌زمینه ورود، رنگ اصلی/ثانویه، عنوان سربرگ صورتحساب	/admin/settings	GET/PATCH /api/admin/settings, POST /api/admin/settings/logo, /api/admin/settings/header-logo, /api/admin/settings/login-bg
فرم خرید/فروش	انتخاب طرح (design1/2/3)، فعال‌سازی تبدیل مثقال به گرم، ضریب تبدیل	/admin/settings	PATCH /api/admin/settings
داشبورد مشتری	۷ چک‌باکس نمایش/مخفی کردن بخش‌ها	/admin/settings	PATCH /api/admin/settings
محاسبه بدهی	انتخاب FROZEN_SUM / MARK_TO_MARKET	/admin/settings	GET/PATCH /api/admin/settings/debt-mode
حالت خرید نقدی	چک‌باکس enableCashPurchaseMode	/admin/settings	PATCH /api/admin/settings
تنظیمات انقضا (v2)	دقیقه اعتبار، نمایش در ادمین، نمایش به مشتری، حذف خودکار، ساعت نگهداری	/admin/settings	PATCH /api/admin/settings
پیامک	ارائه‌دهنده اصلی/پشتیبان، sender، credentials، template، محدودیت‌ها، هزینه‌ها، بلک‌لیست، تست ارسال	/admin/settings/sms	GET/PATCH/POST /api/admin/settings/sms, POST /api/admin/settings/sms/test
۳. تنظیماتی که در دیتابیس/کد هستن اما UI ندارن ❌
تنظیم	دلیل	اولویت
maintenanceMode	حالت تعمیرات سایت - حیاتی برای مدیریت	بالا
siteName (قدیمی)	فیلد deprecated - 필요 없음	پایین
fraudConfig	تنظیمات تقلب - در schema وجود دارد اما هیچ UI/API خاصی ندارد	متوسط
reconConfig	تنظیمات تسویه - در schema وجود دارد اما هیچ UI/API خاصی ندارد	متوسط
smsConfig (بخش‌های پیشرفته)	آمار، اعتبار، پینگ - در SMS page دکمه‌ها هستن اما نمایش کامل نتایج در UI ساده است	متوسط
۴. تنظیماتی که UI دارن اما درست کار نمیکنن / باگ دارن ⚠️
مشکل	توضیح	فایل مربوطه
تضاد فیلدهای انقضا v1 vs v2	هم tradeExpiryMinutes و هم tradeRequestExpiryMinutes وجود دارند. UI از v2 استفاده می‌کنه (tradeRequestExpiryMinutes) اما کدهای دیگر ممکن است از v1 بخونن. در settings.ts خط 130-138 هر دو لود می‌شن.	lib/settings.ts, prisma/schema.prisma
فیلدهای بدهی deprecated در UI	UI از debtMode state جداگانه استفاده می‌کنه (/api/admin/settings/debt-mode) اما در PlatformSettings هم debtCalculationMode هست. دو منبع حقیقت متفاوت!	app/admin/settings/page.tsx:57-106, lib/finance.ts:849
پیش‌فرض‌های dashboardSections نامتوافق	در lib/settings.ts خط 67-75 پیش‌فرض‌ها false هستن (به جز products)، اما در UI خط 233-241 پیش‌فرض‌ها true هستن! این باعث می‌شود تنظیمات اول بار لود نشن یا نادرست ذخیره شن.	lib/settings.ts:67-75 vs app/admin/settings/page.tsx:233-241
internalSiteName ذخیره نمیشه	در UI خط 274-277 فیلد internalSiteName هست اما در updateSettings اگر خالی باشه به publicSiteName ست می‌شه. اما در دیتابیس فیلد internalSiteName وجود نداره! فقط در PlatformSettings تایپ‌اسکریپت هست.	lib/settings.ts:182-185, prisma/schema.prisma
invoiceHeaderTitle در دیتابیس نیست	در UI و تایپ‌اسکریپت هست اما در SiteSettings مدل پرسیما فیلد متناظر وجود نداره. فقط در Redis/memory ذخیره می‌شه.	lib/settings.ts, prisma/schema.prisma
primaryColor/secondaryColor در دیتابیس نیست	مشابه بالا - فقط در Redis/memory.	lib/settings.ts, prisma/schema.prisma
logoUrl/headerLogoUrl/loginBackgroundUrl در دیتابیس نیست	در SiteSettings فقط loginBackgroundUrl هست. logoUrl و headerLogoUrl فقط در PlatformSettings و Redis هستن.	lib/settings.ts, prisma/schema.prisma
enableCashPurchaseMode فقط روی design1 کار می‌کنه	UI خط 656: «در حال حاضر این تنظیم فقط روی طرح اول (design1) اعمال می‌شود» - این یک محدودیت پیاده‌سازی است، نه باگ.	app/admin/settings/page.tsx:655-658
۵. خلاصه اقدامات پیشنهادی
اولویت	اقدام
** بحرانی**	یکسان‌سازی فیلدهای انقضا (حذف v1 یا v2، مرج کامل)
** بحرانی**	اضافه کردن فیلدهای گم‌شده به SiteSettings پرسیما: logoUrl, headerLogoUrl, primaryColor, secondaryColor, invoiceHeaderTitle, internalSiteName, maintenanceMode
** بالا**	اضافه کردن UI برای maintenanceMode
** بالا**	تصحیح پیش‌فرض‌های customerDashboardSections (مطابقت کد با UI)
** متوسط**	جداسازی منبع حقیقت بدهی: یا همه از siteSettings.debtCalculationMode بخونن یا همه از API جداگانه
** متوسط**	پیاده‌سازی fraudConfig و reconConfig در صورت نیاز
** پایین**	بهبود UI پیامک برای نمایش بهتر آمار/اعتبار
۶. فایل‌های کلیدی برای مراجعه
prisma/schema.prisma:371-399 - مدل SiteSettings
lib/settings.ts - منطق لود/سیو تنظیمات (منبع حقیقت در کد)
lib/settings-guard.ts - ولیدیشن زود (Zod)
app/admin/settings/page.tsx - UI اصلی تنظیمات
app/admin/settings/sms/page.tsx - UI پیامک
app/api/admin/settings/route.ts - API اصلی
app/api/admin/settings/debt-mode/route.ts - API بدهی
lib/finance.ts:849-890 - منطق بدهی

---------------------------------------------
# mimo 2.5 گزارش بررسی تنظیمات پنل ادمین
گزارش جامع بررسی تنظیمات پنل ادمین
۱. تنظیماتی که API دارند ولی UI ندارند
۱.۱ حالت تعمیرات (maintenanceMode)
وضعیت دیتابیس: ✅ فیلد maintenanceMode در مدل Prisma وجود دارد
API: ✅ POST /api/admin/quick-actions/maintenance موجود است
UI: ❌ هیچ کنترلی در صفحه تنظیمات یا هیج جای دیگر وجود ندارد
مشکل اضافه: حتی اگر از API فعال شود، در middleware بررسی نمی‌شود و تأثیری روی دسترسی کاربران ندارد
۱.۲ پیکربندی تسویه (reconConfig)
وضعیت دیتابیس: ❌ فیلد جداگانه ندارد (در Redis ذخیره می‌شود)
API: ✅ از طریق GET/PATCH /api/admin/fraud قابل تغییر است
مصرف‌کننده: app/api/admin/reconciliation/close/route.ts:71 — فیلد reconConfig.lockOnClose را می‌خواند
UI: ❌ هیچ صفحه‌ای برای پیکربندی آن وجود ندارد
۱.۳ اکوی توسعه OTP (OTP_DEV_ECHO)
وضعیت دیتابیس: ❌ (فقط در حافظه)
API: ✅ GET/POST /api/admin/config/otp موجود است
UI: ❌ هیچ صفحه‌ای برای کنترل آن وجود ندارد
۲. تنظیماتی که UI دارند ولی مشکل دارند
۲.۱ روش محاسبه بدهی (debtCalculationMode)
UI: ✅ در صفحه تنظیمات موجود است (select box)
مشکل: از API جداگانه PATCH /api/admin/settings/debt-mode استفاده می‌کند که خارج از دکمه «ذخیره» اصلی عمل می‌کند. کاربر باید دو بار ذخیره کند (یکی برای تنظیمات اصلی، یکی برای بدهی). همچنین در فیلدهای v1 و v2 تکرار شده:
v1: tradeExpiryMinutes, showExpiredInAdmin, showExpiredToCustomer, autoDeleteAfterHours
v2: tradeRequestExpiryMinutes, showExpiredRequestsInAdmin, showExpiredRequestsToCustomer, autoDeleteExpiredRequests, expiredRequestRetentionHours
فیلدهای v1 هرگز از UI قابل کنترل نیستند (فقط v2 نمایش داده می‌شود)
۲.۲ پیکربندی تقلب (fraudConfig)
UI: ✅ صفحه /admin/fraud دو فیلد دارد: آستانه برداشت بزرگ و آستانه تعداد انتقال
مشکل: این تنظیمات فقط در Redis ذخیره می‌شوند و در دیتابیس persist نمی‌شوند. با پاک شدن Redis یا ریستارت سرور، مقادیر از بین می‌روند
۲.۳ مانیتورینگ (monitoring)
UI: ✅ صفحه /admin/monitoring وجود دارد
مشکل: صفحه خالی است — فقط متن "Monitoring page content" را نمایش می‌دهد و هیچ اطلاعات یا کنترلی ارائه نمی‌دهد
۳. مشکل بحرانی: عدم ذخیره‌سازی پایدار تنظیمات
تنظیماتی که فقط در Redis ذخیره می‌شوند (با ریستارت از بین می‌روند):
فیلد	توضیح
publicSiteName	نام بیرونی سایت
internalSiteName	نام داخلی سایت
logoUrl	لوگو
headerLogoUrl	لوگوی هدر
primaryColor	رنگ اصلی
secondaryColor	رنگ ثانویه
invoiceHeaderTitle	عنوان صورتحساب
smsConfig	تنظیمات پیامک
fraudConfig	تنظیمات تقلب
reconConfig	تنظیمات تسویه
فیلدهای DB که هرگز توسط updateSettings نوشته نمی‌شوند:
فیلد DB	توضیح
siteName	ستون DB وجود دارد ولی upsert به آن نمی‌نویسد
debtCalculationMode	از طریق API جداگانه مدیریت می‌شود
۴. خلاصه وضعیت
تنظیم	API	UI	مشکل
نام سایت، لوگو، رنگ‌ها	✅	✅	فقط Redis — بدون persist
طرح فرم خرید/فروش	✅	✅	✅ بدون مشکل
تبدیل مثقال به گرم	✅	✅	✅ بدون مشکل
بخش‌های داشبورد مشتری	✅	✅	✅ بدون مشکل
حالت خرید نقدی/اعتباری	✅	✅	✅ بدون مشکل
انقضای درخواست‌ها (v2)	✅	✅	✅ بدون مشکل
روش محاسبه بدهی	✅	✅	ذخیره جداگانه + فیلدهای v1 بدون UI
تنظیمات پیامک	✅	✅	فقط Redis — بدون persist
تنظیمات تقلب	✅	✅	فقط Redis — بدون persist
حالت تعمیرات	✅	❌	بدون UI + بدون بررسی در middleware
پیکربندی تسویه	✅	❌	بدون UI
OTP Dev Echo	✅	❌	بدون UI
مانیتورینگ	✅	✅	صفحه خالی
فیلدهای v1 انقضا	✅	❌	تکرار با v2 و بدون UI