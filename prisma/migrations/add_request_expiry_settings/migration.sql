-- AlterTable: اضافه کردن فیلدهای انقضای درخواست به site_settings
ALTER TABLE "site_settings"
  ADD COLUMN IF NOT EXISTS "tradeExpiryMinutes"    INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS "showExpiredInAdmin"    BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "showExpiredToCustomer" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "autoDeleteAfterHours"  INTEGER NOT NULL DEFAULT 24,
  ADD COLUMN IF NOT EXISTS "tradeRequestExpiryMinutes"     INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS "showExpiredRequestsInAdmin"    BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showExpiredRequestsToCustomer" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "autoDeleteExpiredRequests"     BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "expiredRequestRetentionHours"  INTEGER NOT NULL DEFAULT 24;
