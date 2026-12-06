-- CreateTable
CREATE TABLE "subscriptions" (
    "id" TEXT NOT NULL,
    "idUser" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amount" DECIMAL(65,2) NOT NULL,
    "frequency" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "nextChargeDate" TIMESTAMPTZ(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "reminderDaysBefore" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "subscriptions_idUser_nextChargeDate_idx" ON "subscriptions"("idUser", "nextChargeDate");

-- CreateIndex
CREATE INDEX "subscriptions_active_nextChargeDate_idx" ON "subscriptions"("active", "nextChargeDate");

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
