import { describe, it, expect } from "vitest";

import { Budget } from "../domain/Budget";

describe("Budget", () => {
    it("normalizes the amount and serializes it as decimal.", () => {
        const budget = new Budget("Food", "2026-01", 125.555, 80, "budget-1", "user-1");

        expect(budget.amount).toBe(125.56);
        expect(budget.toDto()).toMatchObject({
            id: "budget-1",
            category: "Food",
            period: "2026-01",
            amount: 125.56,
            alertPercent: 80
        });
    });

    it("rejects invalid periods, amounts and alert percentages.", () => {
        expect(() => new Budget("Food", "2026-13", 100)).toThrow();
        expect(() => new Budget("Food", "2026-1", 100)).toThrow();
        expect(() => new Budget("Food", "2026-01", 0)).toThrow();
        expect(() => new Budget("Food", "2026-01", 100, 0)).toThrow();
        expect(() => new Budget("Food", "2026-01", 100, 101)).toThrow();
    });

    it("marks budgets as near or exceeded using integer cents.", () => {
        expect(Budget.GetStatus(1000, 10000, 80)).toBe("ok");
        expect(Budget.GetStatus(8000, 10000, 80)).toBe("near");
        expect(Budget.GetStatus(10000, 10000, 80)).toBe("exceeded");
        expect(Budget.GetStatus(12000, 10000, 80)).toBe("exceeded");
    });

    it("parses a dto and keeps the period.", () => {
        const budget = Budget.FromDto({
            id: "budget-1",
            category: "Food",
            period: "2026-02",
            amount: 99.99,
            alertPercent: 70
        });

        expect(budget.amount).toBe(99.99);
        expect(budget.period).toBe("2026-02");
        expect(budget.alertPercent).toBe(70);
    });
});
