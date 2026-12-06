import { describe, it, expect, beforeEach } from "@jest/globals";
import { prismaMock } from "../shared/prisma/Singleton";
import { mockTranslator } from "../shared/TranslatorMock";

import { Budget } from "../../core/budget/domain/Budget";
import { BudgetRepository } from "../../core/budget/domain/BudgetRepository";
import { BudgetPrismaRepository } from "../../core/budget/infrastructure/BudgetPrismaRepository";
import { Prisma } from "../../generated/prisma/client";
const Decimal = Prisma.Decimal;

describe("Budget Prisma Repository", () => {
    let repository: BudgetRepository;

    const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";
    const id = "4d511d6e-ea14-4b9b-a40b-b63231e6bb91";
    const period = "2026-01";

    beforeEach(() => {
        repository = new BudgetPrismaRepository(prismaMock, mockTranslator);
    });

    it("Should add a budget.", async () => {
        const budget = new Budget(mockTranslator, "Food", period, 12500, 80, id, idUser);
        prismaMock.budget.create.mockResolvedValue({
            id, idUser, category: "Food", period, 
            amount: Decimal("125.00"), alertPercent: 80, 
            createdAt: new Date(), updatedAt: new Date()
        });

        await expect(repository.add(budget)).resolves.toBeUndefined();
        expect(prismaMock.budget.create).toHaveBeenCalledWith({
            data: {
                id, idUser, category: "Food", period, 
                amount: "125.00", alertPercent: 80
            }
        });
    });

    it("Should update a budget scoped to the user.", async () => {
        const budget = new Budget(mockTranslator, "Travel", period, 50000, 70, id, idUser);
        prismaMock.budget.updateMany.mockResolvedValue({ count: 1 });

        await expect(repository.update(budget)).resolves.toBeUndefined();
        expect(prismaMock.budget.updateMany).toHaveBeenCalledWith({
            where: { idUser, id }, 
            data: {
                category: "Travel", period, 
                amount: "500.00", alertPercent: 70
            }
        });
    });

    it("Should delete a budget scoped to the user.", async () => {
        prismaMock.budget.deleteMany.mockResolvedValue({ count: 1 });

        await expect(repository.delete(idUser, id)).resolves.toBeUndefined();
        expect(prismaMock.budget.deleteMany).toHaveBeenCalledWith({
            where: { idUser, id }
        });
    });

    it("Should aggregate spending by category for the period.", async () => {
        (prismaMock.transaction.groupBy as any).mockResolvedValue([
            { category: "Food", _sum: { value: Decimal("90.00") }, _count: { id: 4 } }, 
            { category: "Transport", _sum: { value: Decimal("250.00") }, _count: { id: 3 } }
        ]);

        const result = await repository.getSpending(idUser, period);

        expect(result).toEqual([
            { category: "Food", spent: 9000, transactionCount: 4 }, 
            { category: "Transport", spent: 25000, transactionCount: 3 }
        ]);
        expect(prismaMock.transaction.groupBy).toHaveBeenCalledWith({
            by: ["category"], 
            where: {
                idUser, 
                type: false, 
                isTransfer: false, 
                category: { not: null }, 
                date: {
                    gte: new Date("2026-01-01T00:00:00.000Z"), 
                    lte: new Date("2026-01-31T23:59:59.999Z")
                }
            }, 
            _sum: { value: true }, 
            _count: { id: true }
        } as any);
    });

    it("Should list the periods with budgets for the notification sweep.", async () => {
        (prismaMock.budget.findMany as any).mockResolvedValue([
            { idUser, period: "2026-01" }
        ]);

        const result = await repository.getActivePeriods();

        expect(result).toEqual([{ idUser, period: "2026-01" }]);
        expect(prismaMock.budget.findMany).toHaveBeenCalledWith({
            select: { idUser: true, period: true }, 
            distinct: ["idUser", "period"]
        });
    });
});
