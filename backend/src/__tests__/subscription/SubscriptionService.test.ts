import { describe, it, expect, beforeEach } from "@jest/globals";
import { mockDeep, mockReset, DeepMockProxy } from "jest-mock-extended";

import { Subscription } from "../../core/subscription/domain/Subscription";
import { SubscriptionRepository } from "../../core/subscription/domain/SubscriptionRepository";
import { SubscriptionService } from "../../core/subscription/application/SubscriptionService";
import { CategoryRepository } from "../../core/category/domain/CategoryRepository";
import { Category } from "../../core/category/domain/Category";
import { mockTranslator } from "../shared/TranslatorMock";

describe("Subscription Service", () => {
    let repository: DeepMockProxy<SubscriptionRepository>;
    let categories: DeepMockProxy<CategoryRepository>;
    let service: SubscriptionService;

    const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";
    const idSubscription = "b0d4f5b0-7e02-4f6b-bc2d-c3c0f9a1d7a1";
    const idSubscriptionTwo = "8a3e8f9b-1828-4bf8-be11-6d1f2a9aab02";
    const now = new Date("2026-01-10T12:00:00.000Z");

    const buildSubscription = (frequency: any = "monthly", 
        nextChargeDate: Date = new Date("2026-01-12T00:00:00.000Z"), 
        active: boolean = true, 
        id: string = idSubscription): Subscription => 
        new Subscription(mockTranslator, "Internet", 4999, frequency, 
            "Services", nextChargeDate, active, 3, undefined, id, idUser);

    beforeEach(() => {
        repository = mockDeep<SubscriptionRepository>();
        categories = mockDeep<CategoryRepository>();
        mockReset(repository);
        mockReset(categories);

        service = new SubscriptionService(repository, categories, mockTranslator);
    });

    it("validates the category before adding a subscription.", async () => {
        const subscription = buildSubscription();
        categories.search.mockResolvedValue(
            new Category(mockTranslator, "Services", "category-1", idUser));

        await service.add(subscription);

        expect(categories.search).toHaveBeenCalledWith(idUser, "Services");
        expect(repository.add).toHaveBeenCalledWith(subscription);
    });

    it("does not add a subscription with a missing category.", async () => {
        const subscription = buildSubscription();
        categories.search.mockResolvedValue(undefined);

        await expect(service.add(subscription)).rejects.toThrow();
        expect(repository.add).not.toHaveBeenCalled();
    });

    it("validates the category before updating a subscription.", async () => {
        const subscription = buildSubscription();
        categories.search.mockResolvedValue(
            new Category(mockTranslator, "Services", "category-1", idUser));

        await service.update(subscription);

        expect(categories.search).toHaveBeenCalledWith(idUser, "Services");
        expect(repository.update).toHaveBeenCalledWith(subscription);
    });

    it("advances the next charge date when marking a subscription as paid.", async () => {
        const subscription = buildSubscription("monthly",
            new Date("2026-01-05T00:00:00.000Z"));
        repository.get.mockResolvedValue(subscription);

        await service.markPaid(idUser, idSubscription, now);

        expect(repository.get).toHaveBeenCalledWith(idUser, idSubscription);
        expect(repository.update).toHaveBeenCalledWith(expect.objectContaining({
            id: idSubscription,
            idUser,
            active: true,
            nextChargeDate: new Date("2026-02-05T00:00:00.000Z")
        }));
        expect(categories.search).not.toHaveBeenCalled();
    });

    it("calculates the list summary from active subscriptions.", async () => {
        const monthly = buildSubscription("monthly", 
            new Date("2026-01-12T00:00:00.000Z"), true, idSubscription);
        const yearly = buildSubscription("yearly", 
            new Date("2026-01-05T00:00:00.000Z"), true, idSubscriptionTwo);
        const paused = buildSubscription("monthly", 
            new Date("2026-01-20T00:00:00.000Z"), false, "paused-id");
        repository.getList.mockResolvedValue([monthly, yearly, paused]);

        const result = await service.getList(idUser, now);

        expect(result.list).toHaveLength(3);
        expect(result.summary).toEqual({
            count: 3, 
            activeCount: 2, 
            pausedCount: 1, 
            overdueCount: 1, 
            upcomingCount: 1, 
            monthlyEstimate: 54.16, 
            annualEstimate: 649.87
        });
    });

    it("delegates get and delete scoped to the user.", async () => {
        repository.get.mockResolvedValue(buildSubscription());

        await service.get(idUser, idSubscription);
        await service.delete(idUser, idSubscription);

        expect(repository.get).toHaveBeenCalledWith(idUser, idSubscription);
        expect(repository.delete).toHaveBeenCalledWith(idUser, idSubscription);
    });
});
