-- CreateTable
CREATE TABLE "budgets" (
    "id" TEXT NOT NULL,
    "idUser" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "amount" DECIMAL(65,2) NOT NULL,
    "alertPercent" INTEGER NOT NULL DEFAULT 80,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "budgets_idUser_category_period_key" ON "budgets"("idUser", "category", "period");

-- CreateIndex
CREATE INDEX "budgets_idUser_period_idx" ON "budgets"("idUser", "period");

-- AddForeignKey
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
