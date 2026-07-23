-- =====================================================
-- Debt Ledger & Trade Meta Migration
-- - Adds independent cash-debt storage in `debts` table
-- - Adds flexible JSON meta column to `trades` table
--   (used for settlementMode: CASH | CREDIT و سایر متادیتا)
-- =====================================================

-- 1) TRADES: Add meta column for flexible per-trade metadata
--    NOTE: IF NOT EXISTS محافظه‌کار است تا در صورت اجرای مجدد، خطا ندهد.
ALTER TABLE trades
  ADD COLUMN IF NOT EXISTS meta JSONB;

-- 2) DEBTS: Independent cash debt per user (amount stored in Toman)
--    مطابق مدل Prisma:
--    model Debt {
--      userId   String   @id
--      amount   Decimal  @db.Decimal(15, 2)
--      updatedAt DateTime @updatedAt
--      user     User     @relation(fields: [userId], references: [id], onDelete: Cascade)
--      @@map("debts")
--    }

CREATE TABLE IF NOT EXISTS debts (
  "userId"   TEXT          PRIMARY KEY,
  amount     DECIMAL(15,2) NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT NOW(),
  CONSTRAINT debts_userId_fkey FOREIGN KEY ("userId") REFERENCES users(id) ON DELETE CASCADE
);





