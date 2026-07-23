-- Add debtCalculationMode column to site_settings for system-wide debt mode configuration
-- This matches the Prisma model:
--   model SiteSettings {
--     id                  String   @id @default(cuid())
--     ...
--     debtCalculationMode String?  @default("FROZEN_SUM")
--   }

ALTER TABLE "site_settings"
ADD COLUMN IF NOT EXISTS "debtCalculationMode" TEXT DEFAULT 'FROZEN_SUM';





