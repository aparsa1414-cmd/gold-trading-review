-- Drop legacy v1 expiry columns (v2 columns are the single source of truth)
ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "tradeExpiryMinutes";
ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "showExpiredInAdmin";
ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "showExpiredToCustomer";
ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "autoDeleteAfterHours";
