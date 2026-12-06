import { describe, it, expect } from "vitest";

import { Subscription } from "../domain/Subscription";

const idSubscription = "b0d4f5b0-7e02-4f6b-bc2d-c3c0f9a1d7a1";
const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";

describe("Subscription", () => {
    it("validates a subscription and serializes the amount as decimal.", () => {
        const subscription = new Subscription("  Internet  ", 49.99, "monthly", 
            "  Services  ", new Date("2026-01-12T00:00:00.000Z"), true, 3, 
            " Fiber", idSubscription, idUser);

        expect(subscription.name).toBe("Internet");
        expect(subscription.category).toBe("Services");
        expect(subscription.notes).toBe("Fiber");
        expect(subscription.toDto()).toMatchObject({
            id: idSubscription, 
            name: "Internet", 
            amount: 49.99, 
            frequency: "monthly", 
            category: "Services", 
            nextChargeDate: "2026-01-12T00:00:00Z", 
            active: true, 
            reminderDaysBefore: 3, 
            notes: "Fiber"
        });
    });

    it("sends null to clear the reminder and notes when editing.", () => {
        const subscription = new Subscription("Internet", 49.99, "monthly", 
            "Services", new Date("2026-01-12T00:00:00.000Z"), true, 
            undefined, undefined, idSubscription, idUser);

        expect(subscription.toDto().reminderDaysBefore).toBeNull();
        expect(subscription.toDto().notes).toBeNull();
    });

    it("parses a DTO and keeps its frequency.", () => {
        const subscription = Subscription.FromDto({
            id: idSubscription, 
            idUser, 
            name: "Gym", 
            amount: 30, 
            frequency: "monthly", 
            category: "Health", 
            nextChargeDate: "2026-02-01T00:00:00.000Z", 
            active: false, 
            reminderDaysBefore: 5
        });

        expect(subscription.amount).toBe(30);
        expect(subscription.frequency).toBe("monthly");
        expect(subscription.active).toBe(false);
        expect(subscription.reminderDaysBefore).toBe(5);
        expect(subscription.toDto().active).toBe(false);
    });

    it("rejects invalid data.", () => {
        expect(() => new Subscription("  ", 10, "monthly", "Services", 
            new Date())).toThrow();
        expect(() => new Subscription("Internet", 0, "monthly", "Services", 
            new Date())).toThrow();
        expect(() => new Subscription("Internet", 10, "daily" as any, 
            "Services", new Date())).toThrow();
        expect(() => new Subscription("Internet", 10, "monthly", "  ", 
            new Date())).toThrow();
        expect(() => new Subscription("Internet", 10, "monthly", "Services", 
            new Date("invalid"))).toThrow();
        expect(() => new Subscription("Internet", 10, "monthly", "Services", 
            new Date(), true, 366)).toThrow();
    });
});
