-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "publicSiteName" TEXT;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "internalSiteName" TEXT;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "logoUrl" TEXT;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "headerLogoUrl" TEXT;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "primaryColor" TEXT;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "secondaryColor" TEXT;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "invoiceHeaderTitle" TEXT;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "smsConfig" JSONB;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "fraudConfig" JSONB;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "reconConfig" JSONB;
