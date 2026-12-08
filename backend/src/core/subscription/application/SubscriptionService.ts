import { Subscription } from "../domain/Subscription";
import { SubscriptionView } from "../domain/SubscriptionView";
import type { SubscriptionSummaryDto, SubscriptionViewDto } from "../domain/SubscriptionView";
import { SubscriptionRepository } from "../domain/SubscriptionRepository";
import { CategoryRepository } from "../../category/domain/CategoryRepository";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { Money } from "../../shared/domain/Money";

export interface SubscriptionListDto {
    list: SubscriptionViewDto[];
    summary: SubscriptionSummaryDto;
}

export class SubscriptionService {
    private readonly repository: SubscriptionRepository;
    private readonly categories: CategoryRepository;
    private readonly translator: TranslatorRepository;

    constructor(repository: SubscriptionRepository, 
        categories: CategoryRepository, 
        translator: TranslatorRepository) {
        this.repository = repository;
        this.categories = categories;
        this.translator = translator;
    }

    private async validateCategory(idUser: string, category: string): Promise<void> {
        const exists = await this.categories.search(idUser, category);
        if (!exists) 
            throw new Error(this.translator.translate(
                "subscriptions.errors.categoryNotFound", { category }));
    }

    async add(subscription: Subscription): Promise<void> {
        await this.validateCategory(subscription.idUser!, subscription.category);

        await this.repository.add(subscription);
    }

    async update(subscription: Subscription): Promise<void> {
        await this.validateCategory(subscription.idUser!, subscription.category);

        await this.repository.update(subscription);
    }

    // registra el pago del periodo actual y adelanta la proxima fecha de
    // cobro. No crea transacciones ni modifica saldos.
    async markPaid(idUser: string, id: string,
        now: Date = new Date()): Promise<void> {
        const subscription: Subscription = await this.repository.get(idUser, id);
        const nextChargeDate: Date =
            subscription.NextChargeDateAfterPayment(now);

        const updated = new Subscription(this.translator,
            subscription.name,
            subscription.amount,
            subscription.frequency,
            subscription.category,
            nextChargeDate,
            subscription.active,
            subscription.reminderDaysBefore,
            subscription.notes,
            subscription.id,
            subscription.idUser,
            subscription.createdAt,
            subscription.updatedAt);

        await this.repository.update(updated);
    }

    async delete(idUser: string, id: string): Promise<void> {
        await this.repository.delete(idUser, id);
    }

    async get(idUser: string, id: string): Promise<Subscription> {
        return this.repository.get(idUser, id);
    }

    async getList(idUser: string, now: Date = new Date()): Promise<SubscriptionListDto> {
        const subscriptions: Subscription[] = await this.repository.getList(idUser);
        const views: SubscriptionView[] = subscriptions.map(
            subscription => new SubscriptionView(subscription, now));

        let activeCount = 0;
        let pausedCount = 0;
        let overdueCount = 0;
        let upcomingCount = 0;
        let monthlyEstimate = 0;
        let annualEstimate = 0;
        for (const view of views) {
            if (view.subscription.active) {
                activeCount++;
                monthlyEstimate += view.monthlyCost;
                annualEstimate += view.annualCost;
            } else {
                pausedCount++;
            }

            if (view.status === "overdue") overdueCount++;
            if (view.isUpcoming) upcomingCount++;
        }

        return {
            list: views.map(view => view.toDto()), 
            summary: {
                count: views.length, 
                activeCount, 
                pausedCount, 
                overdueCount, 
                upcomingCount, 
                monthlyEstimate: Money.fromCents(monthlyEstimate), 
                annualEstimate: Money.fromCents(annualEstimate)
            }
        };
    }
}
