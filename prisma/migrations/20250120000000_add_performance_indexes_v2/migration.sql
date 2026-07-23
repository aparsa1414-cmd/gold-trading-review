-- ============================================
-- Database Performance Optimization - Phase 2
-- Additional Indexes for Query Performance
-- Optimized according to server performance audit
-- ============================================

-- TRADES TABLE - Additional Indexes
-- Index for transactions API - filters by userId, status='EXECUTED', and executedAt
-- Optimizes: WHERE userId = X AND status = 'EXECUTED' AND executedAt < Y
CREATE INDEX IF NOT EXISTS "idx_trades_user_status_executed" 
  ON "trades"("userId", "status", "executedAt" DESC) 
  WHERE "status" = 'EXECUTED' AND "executedAt" IS NOT NULL;

-- Index for inventory queries - filters by userId, productId, status='EXECUTED'
-- Optimizes: WHERE userId = X AND productId = Y AND status = 'EXECUTED'
CREATE INDEX IF NOT EXISTS "idx_trades_user_product_status" 
  ON "trades"("userId", "productId", "status") 
  WHERE "status" = 'EXECUTED';

-- TRANSACTIONS TABLE - Additional Index
-- Index for opening balance calculation - filters by userId, type, createdAt < date
-- Optimizes: WHERE userId = X AND type = Y AND createdAt < Z
CREATE INDEX IF NOT EXISTS "idx_transactions_user_type_created" 
  ON "transactions"("userId", "type", "createdAt" ASC);

-- RESOLUTION_NOTIFICATIONS TABLE - Additional Index
-- Index for pending API - filters by userId, entityType, entityId IN (...)
-- Optimizes: WHERE userId = X AND entityType = Y AND entityId IN (Z1, Z2, ...)
-- Note: This index may already exist from previous migration, but we ensure it exists
CREATE INDEX IF NOT EXISTS "idx_resolution_notifications_user_entity" 
  ON "resolution_notifications"("userId", "entityType", "entityId");

-- PRICE_CONFIGS TABLE - Additional Index
-- Index for price API - filters by active=true, available=true, status='PUBLISHED'
-- Optimizes: WHERE active = true AND available = true AND status = 'PUBLISHED'
CREATE INDEX IF NOT EXISTS "idx_price_configs_active_available_status" 
  ON "price_configs"("active", "available", "status") 
  WHERE "active" = true AND "available" = true;

-- Analyze tables after index creation for query planner optimization
ANALYZE "trades";
ANALYZE "transactions";
ANALYZE "resolution_notifications";
ANALYZE "price_configs";










