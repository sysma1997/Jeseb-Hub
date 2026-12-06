-- CreateTable
CREATE TABLE "savings_goals" (
    "id" TEXT NOT NULL,
    "idUser" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "targetAmount" DECIMAL(65,2) NOT NULL,
    "targetDate" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "savings_goals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "savings_contributions" (
    "id" TEXT NOT NULL,
    "idUser" TEXT NOT NULL,
    "idGoal" TEXT NOT NULL,
    "amount" DECIMAL(65,2) NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "savings_contributions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "savings_goals_idUser_createdAt_idx" ON "savings_goals"("idUser", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "savings_goals_idUser_targetDate_idx" ON "savings_goals"("idUser", "targetDate");

-- CreateIndex
CREATE INDEX "savings_contributions_idUser_idGoal_date_idx" ON "savings_contributions"("idUser", "idGoal", "date" DESC);

-- CreateIndex
CREATE INDEX "savings_contributions_idUser_date_idx" ON "savings_contributions"("idUser", "date" DESC);

-- AddForeignKey
ALTER TABLE "savings_goals" ADD CONSTRAINT "savings_goals_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_idGoal_fkey" FOREIGN KEY ("idGoal") REFERENCES "savings_goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
