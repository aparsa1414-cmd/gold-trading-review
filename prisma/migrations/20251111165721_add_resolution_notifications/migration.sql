-- DropIndex
DROP INDEX "public"."deposits_userId_status_createdAt_idx";

-- DropIndex
DROP INDEX "public"."trades_userId_status_createdAt_idx";

-- DropIndex
DROP INDEX "public"."transfers_fromUserId_status_createdAt_idx";

-- DropIndex
DROP INDEX "public"."transfers_toUserId_status_createdAt_idx";

-- DropIndex
DROP INDEX "public"."withdrawals_userId_status_createdAt_idx";

-- AlterTable
ALTER TABLE "products" ALTER COLUMN "category" SET DEFAULT 'طلای خالص';

-- CreateTable
CREATE TABLE "resolution_notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),

    CONSTRAINT "resolution_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "resolution_notifications_entityType_entityId_key" ON "resolution_notifications"("entityType", "entityId");

-- AddForeignKey
ALTER TABLE "resolution_notifications" ADD CONSTRAINT "resolution_notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
