-- ============================================
-- Database Performance Optimization - Phase 1
-- Critical Indexes for Query Performance
-- Optimized according to DB performance report
-- ============================================

-- TRADES TABLE - Critical Indexes
-- BEFORE: Missing indexes on executedAt and composite patterns
-- AFTER: Added indexes to speed up trade history queries (250-500x improvement expected)

-- Index 1: User executed trades (most common query pattern)
-- Optimizes: WHERE userId = X AND status = 'EXECUTED' ORDER BY executedAt
CREATE INDEX IF NOT EXISTS idx_trades_user_executed 
  ON trades("userId", "executedAt" DESC) 
  WHERE status = 'EXECUTED';

-- Index 2: ExecutedAt standalone (for date range queries)
-- Optimizes: WHERE status = 'EXECUTED' AND executedAt BETWEEN X AND Y
CREATE INDEX IF NOT EXISTS idx_trades_executed_at 
  ON trades("executedAt" DESC) 
  WHERE status = 'EXECUTED' AND "executedAt" IS NOT NULL;

-- Index 3: Product + status + executed (product-specific queries)
-- Optimizes: WHERE productId = X AND status = 'EXECUTED' ORDER BY executedAt
CREATE INDEX IF NOT EXISTS idx_trades_product_status_executed 
  ON trades("productId", status, "executedAt" DESC) 
  WHERE status = 'EXECUTED';

-- Index 4: User + product + status (inventory calculations)
-- Optimizes: WHERE userId = X AND productId = Y AND status = 'EXECUTED'
CREATE INDEX IF NOT EXISTS idx_trades_user_product_status 
  ON trades("userId", "productId", status) 
  WHERE status = 'EXECUTED';

-- Index 5: Side filter (BUY/SELL filtering)
-- Optimizes: WHERE side = 'BUY' OR side = 'SELL' with status filter
CREATE INDEX IF NOT EXISTS idx_trades_side_status 
  ON trades(side, status, "createdAt" DESC);

-- TRANSACTIONS TABLE - Critical Indexes
-- BEFORE: Missing indexes on userId+type and amount
-- AFTER: Added indexes for cash balance aggregation and amount range queries

-- Index 6: User + type (cash balance aggregation)
-- Optimizes: WHERE userId = X AND type = 'DEPOSIT' (aggregation queries)
CREATE INDEX IF NOT EXISTS idx_transactions_user_type 
  ON transactions("userId", type);

-- Index 7: Amount range queries
-- Optimizes: WHERE amount BETWEEN X AND Y
CREATE INDEX IF NOT EXISTS idx_transactions_amount 
  ON transactions(amount) 
  WHERE amount IS NOT NULL;

-- Index 8: CreatedAt standalone (date range without status)
-- Optimizes: WHERE userId = X AND createdAt BETWEEN Y AND Z
CREATE INDEX IF NOT EXISTS idx_transactions_created_at 
  ON transactions("createdAt" DESC);

-- PRODUCTS TABLE - Critical Indexes
-- BEFORE: Missing index on isActive for filtering
-- AFTER: Added composite index for active product queries

-- Index 9: Active products (optimize product listing)
-- Optimizes: WHERE isActive = true ORDER BY createdAt
CREATE INDEX IF NOT EXISTS idx_products_active_created 
  ON products("isActive", "createdAt" DESC) 
  WHERE "isActive" = true;

-- BALANCES TABLE - Critical Indexes
-- BEFORE: Missing indexes for balance lookups
-- AFTER: Added indexes for user balance queries

-- Index 10: User balance lookups
-- Optimizes: WHERE userId = X AND type = 'CASH' or 'ASSET'
CREATE INDEX IF NOT EXISTS idx_balances_user_type 
  ON balances("userId", type);

-- Index 11: Asset balance lookups
-- Optimizes: WHERE userId = X AND symbol = Y
CREATE INDEX IF NOT EXISTS idx_balances_user_symbol 
  ON balances("userId", symbol) 
  WHERE symbol IS NOT NULL;

-- RESOLUTION_NOTIFICATIONS TABLE - Critical Indexes
-- BEFORE: Missing indexes on userId and composite patterns
-- AFTER: Added indexes for unseen notifications queries

-- Index 12: User unseen notifications
-- Optimizes: WHERE userId = X AND seenAt IS NULL
CREATE INDEX IF NOT EXISTS idx_resolution_notifications_user_seen 
  ON resolution_notifications("userId", "seenAt") 
  WHERE "seenAt" IS NULL;

-- Index 13: User + entity lookup
-- Optimizes: WHERE userId = X AND entityType = Y AND entityId = Z
CREATE INDEX IF NOT EXISTS idx_resolution_notifications_user_entity 
  ON resolution_notifications("userId", "entityType", "entityId");

-- Analyze tables after index creation for query planner optimization
ANALYZE trades;
ANALYZE transactions;
ANALYZE products;
ANALYZE balances;
ANALYZE resolution_notifications;


