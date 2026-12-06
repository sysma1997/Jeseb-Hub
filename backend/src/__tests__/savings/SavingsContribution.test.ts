import { describe, it, expect } from "@jest/globals";

import { SavingsContribution } from "../../core/savings/domain/SavingsContribution";
import { mockTranslator } from "../shared/TranslatorMock";

const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";
const idGoal = "6f821f78-0d34-4f41-ae1a-6f67f4e28a51";

describe("SavingsContribution", () => {
    it("validates a contribution and serializes its amount as decimal.", () => {
        const contribution = new SavingsContribution(mockTranslator, 
            new Date("2026-02-10T00:00:00.000Z"), 15050, idGoal, 
            "contribution-1", idUser, "  Bonus  ");

        expect(contribution.note).toBe("Bonus");
        expect(contribution.toDto()).toMatchObject({
            id: "contribution-1", 
            idGoal, 
            amount: 150.50, 
            date: "2026-02-10T00:00:00Z", 
            note: "Bonus"
        });
    });

    it("rejects missing goals, invalid amounts and invalid dates.", () => {
        expect(() => new SavingsContribution(mockTranslator, 
            new Date(), 1000, "")).toThrow();
        expect(() => new SavingsContribution(mockTranslator, 
            new Date(), 0, idGoal)).toThrow();
        expect(() => new SavingsContribution(mockTranslator, 
            new Date("invalid"), 1000, idGoal)).toThrow();
    });

    it("parses a DTO amount into cents.", () => {
        const contribution = SavingsContribution.FromDto(mockTranslator, {
            id: "contribution-1", 
            idGoal, 
            amount: 99.99, 
            date: "2026-02-10T00:00:00.000Z"
        });

        expect(contribution.amount).toBe(9999);
    });
});
