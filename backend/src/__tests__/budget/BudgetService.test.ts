import { describe, it, expect, beforeEach } from "@jest/globals";
import { mockDeep, mockReset, DeepMockProxy } from "jest-mock-extended";

import { Budget } from "../../core/budget/domain/Budget";
import { BudgetRepository } from "../../core/budget/domain/BudgetRepository";
import { BudgetService } from "../../core/budget/application/BudgetService";
import { Category } from "../../core/category/domain/Category";
import { CategoryRepository } from "../../core/category/domain/CategoryRepository";
import { mockTranslator } from "../shared/TranslatorMock";

describe("Budget Service", () => {
    let repository: DeepMockProxy<BudgetRepository>;
    let categories: DeepMockProxy<CategoryRepository>;
    let service: BudgetService;

    const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";
    const idBudget = "4d511d6e-ea14-4b9b-a40b-b63231e6bb91";
    const period = "2026-01";

    beforeEach(() => {
        repository = mockDeep<BudgetRepository>();
        categories = mockDeep<CategoryRepository>();
        mockReset(repository);
        mockReset(categories);

        service = new BudgetService(repository, categories, mockTranslator);
    });

    it("rejects a budget for a category that does not exist.", async () => {
        categories.search.mockResolvedValue(undefined);
        const budget = new Budget(mockTranslator, "Food", period, 10000, 80, idBudget, idUser);

        await expect(service.add(budget)).rejects.toThrow();
        expect(repository.add).not.toHaveBeenCalled();
    });

    it("rejects a duplicate budget for the same category and period.", async () => {
        categories.search.mockResolvedValue(new Category(mockTranslator, "Food", "cat-1", idUser));
        repository.getByCategory.mockResolvedValue(
            new Budget(mockTranslator, "Food", period, 10000, 80, "other", idUser));
        const budget = new Budget(mockTranslator, "Food", period, 10000, 80, idBudget, idUser);

        await expect(service.add(budget)).rejects.toThrow();
        expect(repository.add).not.toHaveBeenCalled();
    });

    it("adds a valid budget.", async () => {
        categories.search.mockResolvedValue(new Category(mockTranslator, "Food", "cat-1", idUser));
        repository.getByCategory.mockResolvedValue(undefined);
        const budget = new Budget(mockTranslator, "Food", period, 10000, 80, idBudget, idUser);

        await service.add(budget);

        expect(repository.add).toHaveBeenCalledWith(budget);
    });

    it("calculates progress, status and summary from transaction spending.", async () => {
        const food = new Budget(mockTranslator, "Food", period, 10000, 80, "budget-food", idUser);
        const transport = new Budget(mockTranslator, "Transport", period, 20000, 50, 
            "budget-transport", idUser);
        repository.getList.mockResolvedValue([food, transport]);
        repository.getSpending.mockResolvedValue([
            { category: "Food", spent: 9000, transactionCount: 4 },
            { category: "Transport", spent: 25000, transactionCount: 3 },
            { category: "Other", spent: 1000, transactionCount: 1 }
        ]);

        const result = await service.getProgress(idUser, period);

        expect(result.list).toHaveLength(2);
        expect(result.list[0]).toMatchObject({
            category: "Food",
            amount: 100,
            spent: 90,
            remaining: 10,
            percent: 90,
            status: "near"
        });
        expect(result.list[1]).toMatchObject({
            category: "Transport",
            amount: 200,
            spent: 250,
            remaining: -50,
            percent: 125,
            status: "exceeded"
        });
        expect(result.summary).toMatchObject({
            period,
            totalAmount: 300,
            totalSpent: 340,
            totalRemaining: -40,
            unbudgetedSpent: 10,
            count: 2,
            nearCount: 1,
            exceededCount: 1
        });
    });

    it("copies only the categories missing in the destination period.", async () => {
        const food = new Budget(mockTranslator, "Food", "2026-01", 10000, 80, "food", idUser);
        const transport = new Budget(mockTranslator, "Transport", "2026-01", 20000, 50, 
            "transport", idUser);
        repository.getList
            .mockResolvedValueOnce([food, transport])
            .mockResolvedValueOnce([food]);
        repository.addMany.mockResolvedValue(1);

        const count = await service.copy(idUser, "2026-01", "2026-02");

        expect(count).toBe(1);
        const [copies] = repository.addMany.mock.calls[0];
        expect(copies).toHaveLength(1);
        expect(copies[0].category).toBe("Transport");
        expect(copies[0].period).toBe("2026-02");
        expect(copies[0].amount).toBe(20000);
    });
});
