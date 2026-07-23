-- CreateTable
CREATE TABLE "price_configs" (
    "id" TEXT NOT NULL,
    "productId" TEXT,
    "side" "TradeSide",
    "tier" TEXT,
    "buySpread" DECIMAL(15,6),
    "sellSpread" DECIMAL(15,6),
    "buySpreadType" TEXT DEFAULT 'FIXED',
    "sellSpreadType" TEXT DEFAULT 'FIXED',
    "formula" TEXT,
    "rates" JSONB,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "mode" TEXT NOT NULL DEFAULT 'SPOT',
    "fixedPrice" DECIMAL(15,2),
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "changeReason" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "price_configs_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "price_configs" ADD CONSTRAINT "price_configs_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
