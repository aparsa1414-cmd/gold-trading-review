-- Performance indexes for frequent filters and sorts (guarded by table existence)

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'trades'
  ) THEN
    CREATE INDEX IF NOT EXISTS "trades_userId_status_createdAt_idx"
      ON "trades"("userId", "status", "createdAt" DESC);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'deposits'
  ) THEN
    CREATE INDEX IF NOT EXISTS "deposits_userId_status_createdAt_idx"
      ON "deposits"("userId", "status", "createdAt" DESC);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'withdrawals'
  ) THEN
    CREATE INDEX IF NOT EXISTS "withdrawals_userId_status_createdAt_idx"
      ON "withdrawals"("userId", "status", "createdAt" DESC);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'transfers'
  ) THEN
    CREATE INDEX IF NOT EXISTS "transfers_fromUserId_status_createdAt_idx"
      ON "transfers"("fromUserId", "status", "createdAt" DESC);
    CREATE INDEX IF NOT EXISTS "transfers_toUserId_status_createdAt_idx"
      ON "transfers"("toUserId", "status", "createdAt" DESC);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'resolution_notifications'
  ) THEN
    CREATE INDEX IF NOT EXISTS "resolution_notifications_userId_createdAt_idx"
      ON "resolution_notifications"("userId", "createdAt" DESC);
  END IF;
END
$$;
