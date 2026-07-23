-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TradeStatus" ADD VALUE 'REJECTED';
ALTER TYPE "TradeStatus" ADD VALUE 'FILLED';

-- AlterEnum
ALTER TYPE "TransactionType" ADD VALUE 'ADJUSTMENT';

-- DropIndex
DROP INDEX "public"."idx_activities_action_created";

-- DropIndex
DROP INDEX "public"."idx_activities_user_created";

-- DropIndex
DROP INDEX "public"."idx_admins_active";

-- DropIndex
DROP INDEX "public"."idx_admins_user_role";

-- DropIndex
DROP INDEX "public"."idx_products_active_category";

-- DropIndex
DROP INDEX "public"."idx_products_symbol_active";

-- DropIndex
DROP INDEX "public"."idx_security_logs_severity_created";

-- DropIndex
DROP INDEX "public"."idx_security_logs_type_created";

-- DropIndex
DROP INDEX "public"."idx_security_logs_user_created";

-- DropIndex
DROP INDEX "public"."idx_trades_product_side";

-- DropIndex
DROP INDEX "public"."idx_trades_user_product";

-- DropIndex
DROP INDEX "public"."idx_trades_user_status";

-- DropIndex
DROP INDEX "public"."idx_transactions_status_created";

-- DropIndex
DROP INDEX "public"."idx_transactions_type_created";

-- DropIndex
DROP INDEX "public"."idx_transactions_user_created";

-- DropIndex
DROP INDEX "public"."idx_transactions_user_type";

-- DropIndex
DROP INDEX "public"."idx_users_created_at";

-- AlterTable
ALTER TABLE "admins" ADD COLUMN     "permissions" JSONB DEFAULT '[]';

-- AlterTable
ALTER TABLE "deposits" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'IRR',
ADD COLUMN     "meta" JSONB;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "frozen" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "kycStatus" TEXT DEFAULT 'PENDING',
ADD COLUMN     "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "withdrawals" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'IRR',
ADD COLUMN     "meta" JSONB;
