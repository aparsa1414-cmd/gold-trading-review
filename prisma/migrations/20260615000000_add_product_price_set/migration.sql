-- CreateTable
CREATE TABLE "product_price_sets" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "sellToCustomerPrice" DECIMAL(15,2) NOT NULL,
    "buyFromCustomerPrice" DECIMAL(15,2) NOT NULL,
    "basePrice" DECIMAL(15,2) NOT NULL,
    "currencyUnit" TEXT NOT NULL DEFAULT 'TOMAN',
    "pricingSource" TEXT NOT NULL DEFAULT 'MANUAL',
    "liveProvider" TEXT,
    "providerSymbol" TEXT,
    "fallbackToManual" BOOLEAN NOT NULL DEFAULT false,
    "maxAllowedStaleSeconds" INTEGER,
    "mode" TEXT NOT NULL DEFAULT 'SPOT',
    "rates" JSONB,
    "sellFormula" TEXT,
    "buyFormula" TEXT,
    "sellSpread" DECIMAL(15,6),
    "buySpread" DECIMAL(15,6),
    "sellSpreadType" TEXT DEFAULT 'FIXED',
    "buySpreadType" TEXT DEFAULT 'FIXED',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "active" BOOLEAN NOT NULL DEFAULT false,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "parentSetId" TEXT,
    "supersededAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_price_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "live_market_prices" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "price" DECIMAL(15,2) NOT NULL,
    "currencyUnit" TEXT NOT NULL DEFAULT 'TOMAN',
    "fetchedAt" TIMESTAMP(3) NOT NULL,
    "staleAfterSeconds" INTEGER,
    "rawPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "live_market_prices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_price_sets_productId_active_status_idx" ON "product_price_sets"("productId", "active", "status");

-- CreateIndex
CREATE INDEX "product_price_sets_productId_status_available_idx" ON "product_price_sets"("productId", "status", "available");

-- CreateIndex
CREATE INDEX "product_price_sets_productId_createdAt_idx" ON "product_price_sets"("productId", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "product_price_sets_productId_version_key" ON "product_price_sets"("productId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "live_market_prices_provider_symbol_key" ON "live_market_prices"("provider", "symbol");

-- CreateIndex
CREATE INDEX "live_market_prices_provider_symbol_fetchedAt_idx" ON "live_market_prices"("provider", "symbol", "fetchedAt");

-- AddForeignKey
ALTER TABLE "product_price_sets" ADD CONSTRAINT "product_price_sets_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
