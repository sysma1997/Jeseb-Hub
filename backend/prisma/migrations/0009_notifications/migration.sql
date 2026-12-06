-- AlterTable
ALTER TABLE "debts" ADD COLUMN "reminderDaysBefore" INTEGER;

-- CreateIndex
CREATE INDEX "debts_dueDate_idx" ON "debts"("dueDate");

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "idUser" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "inApp" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMPTZ(3),
    "emailStatus" TEXT NOT NULL DEFAULT 'none',
    "emailSentAt" TIMESTAMPTZ(3),
    "emailAttempts" INTEGER NOT NULL DEFAULT 0,
    "emailLastAttemptAt" TIMESTAMPTZ(3),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "notifications_idUser_dedupeKey_key" ON "notifications"("idUser", "dedupeKey");

-- CreateIndex
CREATE INDEX "notifications_idUser_createdAt_idx" ON "notifications"("idUser", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "notifications_idUser_readAt_idx" ON "notifications"("idUser", "readAt");

-- CreateIndex
CREATE INDEX "notifications_emailStatus_createdAt_idx" ON "notifications"("emailStatus", "createdAt");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
