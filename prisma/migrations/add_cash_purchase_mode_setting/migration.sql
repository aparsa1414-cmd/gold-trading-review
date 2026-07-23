-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN "enableCashPurchaseMode" BOOLEAN NOT NULL DEFAULT false;

-- Comment
COMMENT ON COLUMN "site_settings"."enableCashPurchaseMode" IS 'فعال‌سازی حالت خرید نقدی - پیش‌فرض: غیرفعال (فقط اعتباری)';
