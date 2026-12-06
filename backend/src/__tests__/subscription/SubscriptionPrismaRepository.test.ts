import { describe, it, expect, beforeEach } from "@jest/globals";
import { prismaMock } from "../shared/prisma/Singleton";
import { mockTranslator } from "../shared/TranslatorMock";

import { Subscription } from "../../core/subscription/domain/Subscription";
import { SubscriptionRepository } from "../../core/subscription/domain/SubscriptionRepository";
import { SubscriptionPrismaRepository } from "../../core/subscription/infrastructure/SubscriptionPrismaRepository";
import { Prisma } from "../../generated/prisma/client";
const Decimal = Prisma.Decimal;

describe("Subscription Prisma Repository", () => {
    let repository: SubscriptionRepository;

    const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";
    const idSubscription = "b0d4f5b0-7e02-4f6b-bc2d-c3c0f9a1d7a1";
    const nextChargeDate = new Date("2026-01-12T00:00:00.000Z");

    const buildSubscription = (): Subscription => 
        new Subscription(mockTranslator, "Internet", 4999, "monthly", 
            "Services", nextChargeDate, true, 3, "Fiber", 
            idSubscription, idUser);

    beforeEach(() => {
        repository = new SubscriptionPrismaRepository(prismaMock, mockTranslator);
    });

    it("Should add a subscription.", async () => {
        prismaMock.subscription.create.mockResolvedValue({
            id: idSubscription, idUser, name: "Internet", 
            amount: Decimal("49.99"), frequency: "monthly", category: "Services", 
            nextChargeDate, active: true, reminderDaysBefore: 3, notes: "Fiber", 
            createdAt: new Date(), updatedAt: new Date()
        });

        await expect(repository.add(buildSubscription())).resolves.toBeUndefined();
        expect(prismaMock.subscription.create).toHaveBeenCalledWith({
            data: {
                id: idSubscription, idUser, name: "Internet", 
                amount: "49.99", frequency: "monthly", category: "Services", 
                nextChargeDate, active: true, reminderDaysBefore: 3, notes: "Fiber"
            }
        });
    });

    it("Should update a subscription scoped to the user.", async () => {
        prismaMock.subscription.updateMany.mockResolvedValue({ count: 1 });

        await expect(repository.update(buildSubscription())).resolves.toBeUndefined();
        expect(prismaMock.subscription.updateMany).toHaveBeenCalledWith({
            where: { idUser, id: idSubscription }, 
            data: {
                name: "Internet", 
                amount: "49.99", 
                frequency: "monthly", 
                category: "Services", 
                nextChargeDate, 
                active: true, 
                reminderDaysBefore: 3, 
                notes: "Fiber"
            }
        });
    });

    it("Should delete a subscription scoped to the user.", async () => {
        prismaMock.subscription.deleteMany.mockResolvedValue({ count: 1 });

        await expect(repository.delete(idUser, idSubscription)).resolves.toBeUndefined();
        expect(prismaMock.subscription.deleteMany).toHaveBeenCalledWith({
            where: { idUser, id: idSubscription }
        });
    });

    it("Should get a subscription scoped to the user and fail when missing.", async () => {
        prismaMock.subscription.findFirst.mockResolvedValue({
            id: idSubscription, idUser, name: "Internet", 
            amount: Decimal("49.99"), frequency: "monthly", category: "Services", 
            nextChargeDate, active: true, reminderDaysBefore: 3, notes: null, 
            createdAt: new Date(), updatedAt: new Date()
        });

        const subscription = await repository.get(idUser, idSubscription);
        expect(subscription.name).toBe("Internet");
        expect(subscription.amount).toBe(4999);
        expect(prismaMock.subscription.findFirst).toHaveBeenCalledWith({
            where: { idUser, id: idSubscription }
        });

        prismaMock.subscription.findFirst.mockResolvedValue(null);
        await expect(repository.get(idUser, "missing")).rejects.toThrow();
    });

    it("Should list subscriptions ordered by active and next charge date.", async () => {
        prismaMock.subscription.findMany.mockResolvedValue([{
            id: idSubscription, idUser, name: "Internet", 
            amount: Decimal("49.99"), frequency: "monthly", category: "Services", 
            nextChargeDate, active: true, reminderDaysBefore: 3, notes: null, 
            createdAt: new Date(), updatedAt: new Date()
        }]);

        const subscriptions = await repository.getList(idUser);

        expect(subscriptions).toHaveLength(1);
        expect(subscriptions[0].name).toBe("Internet");
        expect(prismaMock.subscription.findMany).toHaveBeenCalledWith({
            where: { idUser }, 
            orderBy: [{ active: "desc" }, { nextChargeDate: "asc" }]
        });
    });

    it("Should find due reminder candidates across users.", async () => {
        prismaMock.subscription.findMany.mockResolvedValue([{
            id: idSubscription, idUser, name: "Internet", 
            amount: Decimal("49.99"), frequency: "monthly", category: "Services", 
            nextChargeDate, active: true, reminderDaysBefore: 3, notes: null, 
            createdAt: new Date(), updatedAt: new Date()
        }]);
        const from = new Date("2026-01-10T00:00:00.000Z");
        const until = new Date("2026-01-13T00:00:00.000Z");

        const candidates = await repository.getDueReminderCandidates(from, until);

        expect(candidates).toHaveLength(1);
        expect(prismaMock.subscription.findMany).toHaveBeenCalledWith({
            where: {
                active: true, 
                reminderDaysBefore: { not: null }, 
                nextChargeDate: { gte: from, lte: until }
            }, 
            orderBy: { nextChargeDate: "asc" }
        });
    });
});
