-- CreateEnum
CREATE TYPE "ProductType" AS ENUM ('COIN', 'MELTED', 'GOLD18', 'CUSTOM');

-- AlterTable
ALTER TABLE "products" ADD COLUMN "productType" "ProductType" DEFAULT 'CUSTOM';

-- Comment
COMMENT ON COLUMN "products"."productType" IS 'نوع کالا: COIN=سکه، MELTED=آبشده، GOLD18=طلای ۱۸ عیار، CUSTOM=سفارشی';
