import { describe, it, expect } from "@jest/globals";

import { Budget } from "../../core/budget/domain/Budget";
import { mockTranslator } from "../shared/TranslatorMock";

const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";

describe("Budget", () => {
    it("validates a correct budget and serializes the amount as decimal.", () => {
        const budget = new Budget(mockTranslator, "Food", "2026-01", 12500, 80, 
            "budget-1", idUser);

        expect(budget.amount).toBe(12500);
        expect(budget.alertPercent).toBe(80);
        expect(budget.toDto()).toMatchObject({
            id: "budget-1",
            category: "Food",
            period: "2026-01",
            amount: 125.00,
            alertPercent: 80
        });
    });

    it("rejects invalid periods, amounts and alert percentages.", () => {
        expect(() => new Budget(mockTranslator, "Food", "2026-13", 1000))
            .toThrow();
        expect(() => new Budget(mockTranslator, "Food", "2026-1", 1000))
            .toThrow();
        expect(() => new Budget(mockTranslator, "Food", "2026-01", 0))
            .toThrow();
        expect(() => new Budget(mockTranslator, "Food", "2026-01", 1000, 0))
            .toThrow();
        expect(() => new Budget(mockTranslator, "Food", "2026-01", 1000, 101))
            .toThrow();
    });

    it("calculates the period range in UTC.", () => {
        const range = Budget.PeriodRange("2026-02");

        expect(range.start.toISOString()).toBe("2026-02-01T00:00:00.000Z");
        expect(range.end.toISOString()).toBe("2026-02-28T23:59:59.999Z");
    });

    it("marks the budget as near or exceeded using integer cents.", () => {
        expect(Budget.GetStatus(1000, 10000, 80)).toBe("ok");
        expect(Budget.GetStatus(8000, 10000, 80)).toBe("near");
        expect(Budget.GetStatus(10000, 10000, 80)).toBe("exceeded");
        expect(Budget.GetStatus(12000, 10000, 80)).toBe("exceeded");
    });

    it("parses a DTO amount into cents.", () => {
        const budget = Budget.FromDto(mockTranslator, {
            id: "budget-1",
            idUser,
            category: "Food",
            period: "2026-01",
            amount: 99.99,
            alertPercent: 70
        });

        expect(budget.amount).toBe(9999);
        expect(budget.alertPercent).toBe(70);
    });
});
