-- Add performance indexes for Gold Trading Platform
-- This migration adds optimized indexes for common query patterns

-- User table indexes
CREATE INDEX IF NOT EXISTS "idx_users_email_active" ON "users"("email") WHERE "isActive" = true;
CREATE INDEX IF NOT EXISTS "idx_users_phone_active" ON "users"("phone") WHERE "isActive" = true;
CREATE INDEX IF NOT EXISTS "idx_users_created_at" ON "users"("createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_users_last_login" ON "users"("lastLoginAt" DESC) WHERE "lastLoginAt" IS NOT NULL;

-- Transaction table indexes
CREATE INDEX IF NOT EXISTS "idx_transactions_user_created" ON "transactions"("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_transactions_type_created" ON "transactions"("type", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_transactions_status_created" ON "transactions"("status", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_transactions_amount_range" ON "transactions"("amount") WHERE "amount" > 0;
CREATE INDEX IF NOT EXISTS "idx_transactions_user_type" ON "transactions"("userId", "type", "createdAt" DESC);

-- Product table indexes
CREATE INDEX IF NOT EXISTS "idx_products_active_category" ON "products"("isActive", "category", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_products_symbol_active" ON "products"("symbol", "isActive");
CREATE INDEX IF NOT EXISTS "idx_products_price_range" ON "products"("price") WHERE "price" > 0;

-- Trade table indexes
CREATE INDEX IF NOT EXISTS "idx_trades_user_status" ON "trades"("userId", "status", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_trades_product_side" ON "trades"("productId", "side", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_trades_executed_at" ON "trades"("executedAt" DESC) WHERE "executedAt" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_trades_user_product" ON "trades"("userId", "productId", "createdAt" DESC);

-- Activity table indexes
CREATE INDEX IF NOT EXISTS "idx_activities_user_created" ON "activities"("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_activities_action_created" ON "activities"("action", "createdAt" DESC);

-- Security logs indexes
CREATE INDEX IF NOT EXISTS "idx_security_logs_user_created" ON "security_logs"("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_security_logs_type_created" ON "security_logs"("type", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_security_logs_severity_created" ON "security_logs"("severity", "createdAt" DESC);

-- Admin table indexes
CREATE INDEX IF NOT EXISTS "idx_admins_user_role" ON "admins"("userId", "role", "isActive");
CREATE INDEX IF NOT EXISTS "idx_admins_active" ON "admins"("isActive", "createdAt" DESC);

-- Update table statistics for better query planning
ANALYZE;