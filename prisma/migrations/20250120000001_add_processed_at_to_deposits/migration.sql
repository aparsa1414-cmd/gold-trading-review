-- Add processedAt column to deposits table if it doesn't exist
-- This field is used for idempotency checks in financial operations

ALTER TABLE "deposits" 
ADD COLUMN IF NOT EXISTS "processedAt" TIMESTAMP(3);

-- Add comment to document the field's purpose
COMMENT ON COLUMN "deposits"."processedAt" IS 'Timestamp when request was processed (for idempotency)';










