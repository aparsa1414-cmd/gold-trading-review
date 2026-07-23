-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "buyFormDesign" TEXT NOT NULL DEFAULT 'design2';
