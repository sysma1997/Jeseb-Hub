import { describe, it, expect } from "@jest/globals";

import { Subscription } from "../../core/subscription/domain/Subscription";
import { SubscriptionView } from "../../core/subscription/domain/SubscriptionView";
import { mockTranslator } from "../shared/TranslatorMock";

const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";
const idSubscription = "b0d4f5b0-7e02-4f6b-bc2d-c3c0f9a1d7a1";
const now = new Date("2026-01-10T12:00:00.000Z");

describe("Subscription", () => {
    it("validates a subscription and serializes the amount as decimal.", () => {
        const subscription = new Subscription(mockTranslator, "  Internet  ", 
            4999, "monthly", "  Services  ", 
            new Date("2026-01-12T00:00:00.000Z"), true, 3, " Fiber", 
            idSubscription, idUser);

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

    it("calculates monthly and annual estimates with integer cents.", () => {
        const monthly = new Subscription(mockTranslator, "Internet", 4999, 
            "monthly", "Services", now);
        const yearly = new Subscription(mockTranslator, "Insurance", 12000, 
            "yearly", "Services", now);
        const weekly = new Subscription(mockTranslator, "Cleaner", 1000, 
            "weekly", "Home", now);
        const quarterly = new Subscription(mockTranslator, "Water", 3000, 
            "quarterly", "Home", now);

        expect(monthly.monthlyCost).toBe(4999);
        expect(monthly.annualCost).toBe(59988);
        expect(yearly.monthlyCost).toBe(1000);
        expect(yearly.annualCost).toBe(12000);
        expect(weekly.monthlyCost).toBe(4333);
        expect(weekly.annualCost).toBe(52000);
        expect(quarterly.monthlyCost).toBe(1000);
        expect(quarterly.annualCost).toBe(12000);
    });

    it("derives overdue, today, upcoming and paused states in UTC.", () => {
        const overdue = new Subscription(mockTranslator, "Internet", 4999, 
            "monthly", "Services", new Date("2026-01-09T00:00:00.000Z"));
        const today = new Subscription(mockTranslator, "Internet", 4999, 
            "monthly", "Services", new Date("2026-01-10T00:00:00.000Z"));
        const upcoming = new Subscription(mockTranslator, "Internet", 4999, 
            "monthly", "Services", new Date("2026-01-12T00:00:00.000Z"));
        const paused = new Subscription(mockTranslator, "Internet", 4999, 
            "monthly", "Services", new Date("2026-01-12T00:00:00.000Z"), false);

        expect(overdue.Status(now)).toBe("overdue");
        expect(today.Status(now)).toBe("today");
        expect(upcoming.Status(now)).toBe("upcoming");
        expect(paused.Status(now)).toBe("paused");
    });

    it("advances the next charge date after a payment in UTC.", () => {
        const monthlyOverdue = new Subscription(mockTranslator, "Internet",
            4999, "monthly", "Services",
            new Date("2026-01-05T00:00:00.000Z"));
        const monthlyToday = new Subscription(mockTranslator, "Internet",
            4999, "monthly", "Services",
            new Date("2026-01-10T00:00:00.000Z"));
        const monthlyMissed = new Subscription(mockTranslator, "Internet",
            4999, "monthly", "Services",
            new Date("2025-11-15T00:00:00.000Z"));
        const weekly = new Subscription(mockTranslator, "Cleaner", 1000,
            "weekly", "Home", new Date("2025-12-29T00:00:00.000Z"));
        const yearly = new Subscription(mockTranslator, "Insurance", 12000,
            "yearly", "Services", new Date("2025-01-01T00:00:00.000Z"));

        expect(monthlyOverdue.NextChargeDateAfterPayment(now))
            .toEqual(new Date("2026-02-05T00:00:00.000Z"));
        expect(monthlyToday.NextChargeDateAfterPayment(now))
            .toEqual(new Date("2026-02-10T00:00:00.000Z"));
        expect(monthlyMissed.NextChargeDateAfterPayment(now))
            .toEqual(new Date("2026-01-15T00:00:00.000Z"));
        expect(weekly.NextChargeDateAfterPayment(now))
            .toEqual(new Date("2026-01-12T00:00:00.000Z"));
        expect(yearly.NextChargeDateAfterPayment(now))
            .toEqual(new Date("2027-01-01T00:00:00.000Z"));
    });

    it("builds a view with computed costs, days and status.", () => {
        const subscription = new Subscription(mockTranslator, "Internet", 4999, 
            "monthly", "Services", new Date("2026-01-12T00:00:00.000Z"), 
            true, 3, undefined, idSubscription, idUser);
        const view = new SubscriptionView(subscription, now);

        expect(view.daysUntil).toBe(2);
        expect(view.status).toBe("upcoming");
        expect(view.isUpcoming).toBe(true);
        expect(view.toDto()).toMatchObject({
            monthlyCost: 49.99, 
            annualCost: 599.88, 
            daysUntil: 2, 
            status: "upcoming"
        });
    });

    it("parses a DTO amount into cents.", () => {
        const subscription = Subscription.FromDto(mockTranslator, {
            id: idSubscription, 
            idUser, 
            name: "Internet", 
            amount: 49.99, 
            frequency: "monthly", 
            category: "Services", 
            nextChargeDate: "2026-01-12T00:00:00.000Z", 
            active: true, 
            reminderDaysBefore: 3
        });

        expect(subscription.amount).toBe(4999);
        expect(subscription.toDto().amount).toBe(49.99);
    });

    it("rejects invalid names, amounts, frequencies, categories, dates and reminders.", () => {
        expect(() => new Subscription(mockTranslator, "  ", 1000, 
            "monthly", "Services", now)).toThrow();
        expect(() => new Subscription(mockTranslator, "Internet", 0, 
            "monthly", "Services", now)).toThrow();
        expect(() => new Subscription(mockTranslator, "Internet", 1000, 
            "daily" as any, "Services", now)).toThrow();
        expect(() => new Subscription(mockTranslator, "Internet", 1000, 
            "monthly", "  ", now)).toThrow();
        expect(() => new Subscription(mockTranslator, "Internet", 1000, 
            "monthly", "Services", new Date("invalid"))).toThrow();
        expect(() => new Subscription(mockTranslator, "Internet", 1000, 
            "monthly", "Services", now, true, 366)).toThrow();
    });
});
