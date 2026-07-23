-- AlterTable
ALTER TABLE "deposits" ADD COLUMN     "processedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "trades" ADD COLUMN     "processedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "transfers" ADD COLUMN     "processedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "withdrawals" ADD COLUMN     "processedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "admin_notifications" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "link" TEXT,
    "meta" JSONB,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "admin_notifications_adminId_read_createdAt_idx" ON "admin_notifications"("adminId", "read", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "deposits_userId_status_createdAt_idx" ON "deposits"("userId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "deposits_status_createdAt_idx" ON "deposits"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "price_configs_active_available_status_idx" ON "price_configs"("active", "available", "status");

-- CreateIndex
CREATE INDEX "resolution_notifications_userId_entityType_entityId_idx" ON "resolution_notifications"("userId", "entityType", "entityId");

-- CreateIndex
CREATE INDEX "trades_userId_status_createdAt_idx" ON "trades"("userId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "trades_productId_createdAt_idx" ON "trades"("productId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "trades_status_createdAt_idx" ON "trades"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "trades_userId_status_executedAt_idx" ON "trades"("userId", "status", "executedAt" DESC);

-- CreateIndex
CREATE INDEX "trades_userId_productId_status_idx" ON "trades"("userId", "productId", "status");

-- CreateIndex
CREATE INDEX "transactions_userId_status_createdAt_idx" ON "transactions"("userId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "transactions_type_status_createdAt_idx" ON "transactions"("type", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "transactions_status_createdAt_idx" ON "transactions"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "transactions_userId_type_createdAt_idx" ON "transactions"("userId", "type", "createdAt" ASC);

-- CreateIndex
CREATE INDEX "transfers_fromUserId_status_createdAt_idx" ON "transfers"("fromUserId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "transfers_toUserId_status_createdAt_idx" ON "transfers"("toUserId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "transfers_status_createdAt_idx" ON "transfers"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "withdrawals_userId_status_createdAt_idx" ON "withdrawals"("userId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "withdrawals_status_createdAt_idx" ON "withdrawals"("status", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "admin_notifications" ADD CONSTRAINT "admin_notifications_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "admins"("id") ON DELETE CASCADE ON UPDATE CASCADE;
