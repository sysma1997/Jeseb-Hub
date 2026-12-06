import { describe, it, expect, beforeEach } from "@jest/globals";
import { prismaMock } from "../shared/prisma/Singleton";
import { mockTranslator } from "../shared/TranslatorMock";

import { SavingsGoal } from "../../core/savings/domain/SavingsGoal";
import { SavingsContribution } from "../../core/savings/domain/SavingsContribution";
import { SavingsRepository } from "../../core/savings/domain/SavingsRepository";
import { SavingsPrismaRepository } from "../../core/savings/infrastructure/SavingsPrismaRepository";
import { Prisma } from "../../generated/prisma/client";
const Decimal = Prisma.Decimal;

describe("Savings Prisma Repository", () => {
    let repository: SavingsRepository;

    const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";
    const idGoal = "6f821f78-0d34-4f41-ae1a-6f67f4e28a51";
    const idContribution = "a864c4ec-cc69-4a1c-8a3e-14e82a9ed9da";

    beforeEach(() => {
        repository = new SavingsPrismaRepository(prismaMock, mockTranslator);
    });

    it("Should add a savings goal.", async () => {
        const goal = new SavingsGoal(mockTranslator, "Trip", 12500, 
            new Date("2026-07-01T00:00:00.000Z"), idGoal, idUser);
        prismaMock.savingsGoal.create.mockResolvedValue({
            id: idGoal, idUser, name: "Trip", 
            targetAmount: Decimal("125.00"), 
            targetDate: new Date("2026-07-01T00:00:00.000Z"), 
            createdAt: new Date(), updatedAt: new Date()
        });

        await expect(repository.add(goal)).resolves.toBeUndefined();
        expect(prismaMock.savingsGoal.create).toHaveBeenCalledWith({
            data: {
                id: idGoal, idUser, name: "Trip", 
                targetAmount: "125.00", 
                targetDate: new Date("2026-07-01T00:00:00.000Z")
            }
        });
    });

    it("Should update a savings goal scoped to the user.", async () => {
        const goal = new SavingsGoal(mockTranslator, "House", 5000000, undefined, 
            idGoal, idUser);
        prismaMock.savingsGoal.updateMany.mockResolvedValue({ count: 1 });

        await expect(repository.update(goal)).resolves.toBeUndefined();
        expect(prismaMock.savingsGoal.updateMany).toHaveBeenCalledWith({
            where: { idUser, id: idGoal }, 
            data: {
                name: "House", 
                targetAmount: "50000.00", 
                targetDate: null
            }
        });
    });

    it("Should delete a savings goal scoped to the user.", async () => {
        prismaMock.savingsGoal.deleteMany.mockResolvedValue({ count: 1 });

        await expect(repository.delete(idUser, idGoal)).resolves.toBeUndefined();
        expect(prismaMock.savingsGoal.deleteMany).toHaveBeenCalledWith({
            where: { idUser, id: idGoal }
        });
    });

    it("Should get a savings goal scoped to the user and fail when missing.", async () => {
        prismaMock.savingsGoal.findFirst.mockResolvedValue({
            id: idGoal, idUser, name: "Trip", 
            targetAmount: Decimal("125.00"), targetDate: null, 
            createdAt: new Date(), updatedAt: new Date()
        });

        const goal = await repository.get(idUser, idGoal);
        expect(goal.name).toBe("Trip");
        expect(goal.targetAmount).toBe(12500);
        expect(prismaMock.savingsGoal.findFirst).toHaveBeenCalledWith({
            where: { idUser, id: idGoal }
        });

        prismaMock.savingsGoal.findFirst.mockResolvedValue(null);
        await expect(repository.get(idUser, "missing")).rejects.toThrow();
    });

    it("Should list savings goals for the user.", async () => {
        prismaMock.savingsGoal.findMany.mockResolvedValue([{
            id: idGoal, idUser, name: "Trip", 
            targetAmount: Decimal("125.00"), targetDate: null, 
            createdAt: new Date(), updatedAt: new Date()
        }]);

        const goals = await repository.getList(idUser);

        expect(goals).toHaveLength(1);
        expect(goals[0].name).toBe("Trip");
    });

    it("Should aggregate the saved amount per goal.", async () => {
        (prismaMock.savingsContribution.groupBy as any).mockResolvedValue([
            { idGoal, _sum: { amount: Decimal("150.50") }, _count: { id: 3 } }
        ]);

        const result = await repository.getTotals(idUser);

        expect(result).toEqual([
            { idGoal, saved: 15050, contributionCount: 3 }
        ]);
        expect(prismaMock.savingsContribution.groupBy).toHaveBeenCalledWith({
            by: ["idGoal"], 
            where: { idUser }, 
            _sum: { amount: true }, 
            _count: { id: true }
        } as any);
    });

    it("Should add a contribution.", async () => {
        const contribution = new SavingsContribution(mockTranslator, 
            new Date("2026-02-10T00:00:00.000Z"), 5050, idGoal, 
            idContribution, idUser, "Bonus");
        prismaMock.savingsContribution.create.mockResolvedValue({
            id: idContribution, idUser, idGoal, 
            amount: Decimal("50.50"), 
            date: new Date("2026-02-10T00:00:00.000Z"), 
            note: "Bonus", createdAt: new Date()
        });

        await expect(repository.addContribution(contribution)).resolves.toBeUndefined();
        expect(prismaMock.savingsContribution.create).toHaveBeenCalledWith({
            data: {
                id: idContribution, idUser, idGoal, 
                amount: "50.50", 
                date: new Date("2026-02-10T00:00:00.000Z"), 
                note: "Bonus"
            }
        });
    });

    it("Should list contributions scoped to the user and goal.", async () => {
        prismaMock.savingsContribution.findMany.mockResolvedValue([{
            id: idContribution, idUser, idGoal, 
            amount: Decimal("50.50"), 
            date: new Date("2026-02-10T00:00:00.000Z"), 
            note: null, createdAt: new Date()
        }]);

        const contributions = await repository.getContributions(idUser, idGoal);

        expect(contributions).toHaveLength(1);
        expect(contributions[0].amount).toBe(5050);
        expect(prismaMock.savingsContribution.findMany).toHaveBeenCalledWith({
            where: { idUser, idGoal }, 
            orderBy: [{ date: "desc" }, { createdAt: "desc" }]
        });
    });

    it("Should delete a contribution scoped to the user and goal.", async () => {
        prismaMock.savingsContribution.deleteMany.mockResolvedValue({ count: 1 });

        await expect(repository.deleteContribution(idUser, idGoal, idContribution))
            .resolves.toBeUndefined();
        expect(prismaMock.savingsContribution.deleteMany).toHaveBeenCalledWith({
            where: { idUser, idGoal, id: idContribution }
        });
    });
});
