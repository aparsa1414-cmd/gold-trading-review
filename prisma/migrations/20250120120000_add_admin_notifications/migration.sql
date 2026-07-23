-- CreateTable (idempotent)
CREATE TABLE IF NOT EXISTS "admin_notifications" (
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

-- CreateIndex (idempotent)
CREATE INDEX IF NOT EXISTS "admin_notifications_adminId_read_createdAt_idx"
  ON "admin_notifications"("adminId", "read", "createdAt" DESC);

-- AddForeignKey (idempotent via constraint existence check)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'admin_notifications_adminId_fkey'
  ) THEN
    ALTER TABLE "admin_notifications"
      ADD CONSTRAINT "admin_notifications_adminId_fkey"
      FOREIGN KEY ("adminId") REFERENCES "admins"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;







