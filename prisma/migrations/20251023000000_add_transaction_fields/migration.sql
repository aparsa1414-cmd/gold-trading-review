-- AlterTable
-- Add missing fields to transactions table to match schema.prisma
ALTER TABLE "transactions" ADD COLUMN "links" JSONB;
ALTER TABLE "transactions" ADD COLUMN "meta" JSONB;
ALTER TABLE "transactions" ADD COLUMN "reference" TEXT;

-- Also add missing fields to activities and sms_messages based on schema
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "meta" JSONB;
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "entity" TEXT;
ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "entityId" TEXT;

ALTER TABLE "sms_messages" ADD COLUMN IF NOT EXISTS "cost" DECIMAL(10,2);

-- Add missing enum values
ALTER TYPE "TransferStatus" ADD VALUE IF NOT EXISTS 'REJECTED';
ALTER TYPE "TransferStatus" ADD VALUE IF NOT EXISTS 'CONFIRMED';

