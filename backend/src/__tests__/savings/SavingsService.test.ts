import { describe, it, expect, beforeEach } from "@jest/globals";
import { mockDeep, mockReset, DeepMockProxy } from "jest-mock-extended";

import { SavingsGoal } from "../../core/savings/domain/SavingsGoal";
import { SavingsContribution } from "../../core/savings/domain/SavingsContribution";
import { SavingsRepository } from "../../core/savings/domain/SavingsRepository";
import { SavingsService } from "../../core/savings/application/SavingsService";
import { mockTranslator } from "../shared/TranslatorMock";

describe("Savings Service", () => {
    let repository: DeepMockProxy<SavingsRepository>;
    let service: SavingsService;

    const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";
    const idGoal = "6f821f78-0d34-4f41-ae1a-6f67f4e28a51";
    const idGoalTwo = "8a3e8f9b-1828-4bf8-be11-6d1f2a9aab02";

    beforeEach(() => {
        repository = mockDeep<SavingsRepository>();
        mockReset(repository);

        service = new SavingsService(repository, mockTranslator);
    });

    it("adds a goal through the repository.", async () => {
        const goal = new SavingsGoal(mockTranslator, "Trip", 10000, undefined, 
            idGoal, idUser);

        await service.add(goal);

        expect(repository.add).toHaveBeenCalledWith(goal);
    });

    it("calculates progress, status and summary from contributions.", async () => {
        const active = new SavingsGoal(mockTranslator, "Trip", 10000, undefined, 
            idGoal, idUser);
        const completed = new SavingsGoal(mockTranslator, "Laptop", 20000, undefined, 
            idGoalTwo, idUser);
        repository.getList.mockResolvedValue([active, completed]);
        repository.getTotals.mockResolvedValue([
            { idGoal, saved: 5000, contributionCount: 2 }, 
            { idGoal: idGoalTwo, saved: 25000, contributionCount: 3 }
        ]);

        const result = await service.getProgress(idUser);

        expect(result.list).toHaveLength(2);
        expect(result.list[0]).toMatchObject({
            name: "Trip", 
            targetAmount: 100, 
            saved: 50, 
            remaining: 50, 
            percent: 50, 
            status: "active", 
            contributionCount: 2
        });
        expect(result.list[1]).toMatchObject({
            name: "Laptop", 
            targetAmount: 200, 
            saved: 250, 
            remaining: 0, 
            percent: 125, 
            status: "completed", 
            contributionCount: 3
        });
        expect(result.summary).toEqual({
            count: 2, 
            activeCount: 1, 
            completedCount: 1, 
            totalTarget: 300, 
            totalSaved: 300, 
            totalRemaining: 0
        });
    });

    it("returns an empty summary when there are no goals.", async () => {
        repository.getList.mockResolvedValue([]);
        repository.getTotals.mockResolvedValue([]);

        const result = await service.getProgress(idUser);

        expect(result).toEqual({
            list: [], 
            summary: {
                count: 0, 
                activeCount: 0, 
                completedCount: 0, 
                totalTarget: 0, 
                totalSaved: 0, 
                totalRemaining: 0
            }
        });
    });

    it("checks ownership before adding a contribution.", async () => {
        const contribution = new SavingsContribution(mockTranslator, 
            new Date("2026-02-10T00:00:00.000Z"), 5000, idGoal, 
            "contribution-1", idUser);
        repository.get.mockResolvedValue(
            new SavingsGoal(mockTranslator, "Trip", 10000, undefined, idGoal, idUser));

        await service.addContribution(contribution);

        expect(repository.get).toHaveBeenCalledWith(idUser, idGoal);
        expect(repository.addContribution).toHaveBeenCalledWith(contribution);
    });

    it("does not add a contribution when the goal does not belong to the user.", async () => {
        const contribution = new SavingsContribution(mockTranslator, 
            new Date("2026-02-10T00:00:00.000Z"), 5000, idGoal, 
            "contribution-1", idUser);
        repository.get.mockRejectedValue(new Error("Savings goal not found."));

        await expect(service.addContribution(contribution)).rejects.toThrow();
        expect(repository.addContribution).not.toHaveBeenCalled();
    });

    it("checks ownership before listing contributions.", async () => {
        repository.get.mockResolvedValue(
            new SavingsGoal(mockTranslator, "Trip", 10000, undefined, idGoal, idUser));
        repository.getContributions.mockResolvedValue([]);

        await service.getContributions(idUser, idGoal);

        expect(repository.get).toHaveBeenCalledWith(idUser, idGoal);
        expect(repository.getContributions).toHaveBeenCalledWith(idUser, idGoal);
    });

    it("checks ownership before deleting a contribution.", async () => {
        repository.get.mockResolvedValue(
            new SavingsGoal(mockTranslator, "Trip", 10000, undefined, idGoal, idUser));

        await service.deleteContribution(idUser, idGoal, "contribution-1");

        expect(repository.get).toHaveBeenCalledWith(idUser, idGoal);
        expect(repository.deleteContribution).toHaveBeenCalledWith(
            idUser, idGoal, "contribution-1");
    });
});
