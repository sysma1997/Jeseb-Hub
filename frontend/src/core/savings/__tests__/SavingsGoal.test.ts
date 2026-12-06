import { describe, it, expect } from "vitest";

import { SavingsGoal } from "../domain/SavingsGoal";
import { SavingsContribution } from "../domain/SavingsContribution";

describe("SavingsGoal", () => {
    it("normalizes the target amount and serializes it as decimal.", () => {
        const goal = new SavingsGoal("  Vacation  ", 125.555, 
            new Date("2026-07-01T00:00:00.000Z"), "goal-1", "user-1");

        expect(goal.name).toBe("Vacation");
        expect(goal.targetAmount).toBe(125.56);
        expect(goal.toDto()).toMatchObject({
            id: "goal-1", 
            name: "Vacation", 
            targetAmount: 125.56, 
            targetDate: "2026-07-01T00:00:00Z"
        });
    });

    it("rejects empty names, invalid amounts and invalid dates.", () => {
        expect(() => new SavingsGoal("  ", 100)).toThrow();
        expect(() => new SavingsGoal("Goal", 0)).toThrow();
        expect(() => new SavingsGoal("Goal", -5)).toThrow();
        expect(() => new SavingsGoal("Goal", 100, new Date("invalid"))).toThrow();
    });

    it("parses a dto and keeps the target date.", () => {
        const goal = SavingsGoal.FromDto({
            id: "goal-1", 
            name: "Laptop", 
            targetAmount: 99.99, 
            targetDate: "2026-12-31T00:00:00.000Z"
        });

        expect(goal.targetAmount).toBe(99.99);
        expect(goal.targetDate?.toISOString()).toBe("2026-12-31T00:00:00.000Z");
    });
});

describe("SavingsContribution", () => {
    it("normalizes the amount and serializes its date.", () => {
        const contribution = new SavingsContribution(
            new Date("2026-02-10T00:00:00.000Z"), 50.555, 
            "goal-1", "contribution-1", "user-1", "  Bonus  ");

        expect(contribution.amount).toBe(50.56);
        expect(contribution.note).toBe("Bonus");
        expect(contribution.toDto()).toMatchObject({
            id: "contribution-1", 
            idGoal: "goal-1", 
            amount: 50.56, 
            date: "2026-02-10T00:00:00Z", 
            note: "Bonus"
        });
    });

    it("rejects invalid amounts and dates.", () => {
        expect(() => new SavingsContribution(new Date(), 0, "goal-1")).toThrow();
        expect(() => new SavingsContribution(new Date("invalid"), 10, "goal-1"))
            .toThrow();
    });
});
