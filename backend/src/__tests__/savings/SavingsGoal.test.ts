import { describe, it, expect } from "@jest/globals";

import { SavingsGoal } from "../../core/savings/domain/SavingsGoal";
import { SavingsGoalProgress } from "../../core/savings/domain/SavingsProgress";
import { mockTranslator } from "../shared/TranslatorMock";

const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";
const idGoal = "6f821f78-0d34-4f41-ae1a-6f67f4e28a51";

describe("SavingsGoal", () => {
    it("validates a goal and serializes the target amount as decimal.", () => {
        const goal = new SavingsGoal(mockTranslator, "  Vacation  ", 12500, 
            new Date("2026-07-01T00:00:00.000Z"), idGoal, idUser);

        expect(goal.name).toBe("Vacation");
        expect(goal.targetAmount).toBe(12500);
        expect(goal.toDto()).toMatchObject({
            id: idGoal, 
            name: "Vacation", 
            targetAmount: 125.00, 
            targetDate: "2026-07-01T00:00:00Z"
        });
    });

    it("allows a goal without a target date.", () => {
        const goal = new SavingsGoal(mockTranslator, "Emergency fund", 50000, 
            undefined, idGoal, idUser);

        expect(goal.targetDate).toBeUndefined();
        expect(goal.toDto().targetDate).toBeUndefined();
    });

    it("rejects empty names, invalid amounts and invalid dates.", () => {
        expect(() => new SavingsGoal(mockTranslator, "  ", 1000)).toThrow();
        expect(() => new SavingsGoal(mockTranslator, "Goal", 0)).toThrow();
        expect(() => new SavingsGoal(mockTranslator, "Goal", -100)).toThrow();
        expect(() => new SavingsGoal(mockTranslator, "Goal", 1000, 
            new Date("invalid"))).toThrow();
    });

    it("parses a DTO amount into cents and keeps the target date.", () => {
        const goal = SavingsGoal.FromDto(mockTranslator, {
            id: idGoal, 
            idUser, 
            name: "Laptop", 
            targetAmount: 1299.99, 
            targetDate: "2026-12-31T00:00:00.000Z"
        });

        expect(goal.targetAmount).toBe(129999);
        expect(goal.toDto().targetAmount).toBe(1299.99);
    });
});

describe("SavingsGoalProgress", () => {
    it("calculates progress and marks a goal as completed.", () => {
        const goal = new SavingsGoal(mockTranslator, "Trip", 10000, undefined, 
            idGoal, idUser);
        const active = new SavingsGoalProgress(goal, 2500, 2);
        const completed = new SavingsGoalProgress(goal, 12500, 4);

        expect(active.percent).toBe(25);
        expect(active.remaining).toBe(7500);
        expect(active.status).toBe("active");
        expect(completed.percent).toBe(125);
        expect(completed.remaining).toBe(0);
        expect(completed.status).toBe("completed");
    });
});
