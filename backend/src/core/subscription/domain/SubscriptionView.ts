import { Subscription } from "./Subscription";
import type { SubscriptionDto } from "./Subscription";
import type { SubscriptionStatus } from "./Subscription";
import { Money } from "../../shared/domain/Money";

export interface SubscriptionViewDto extends SubscriptionDto {
    monthlyCost: number;
    annualCost: number;
    daysUntil: number;
    status: SubscriptionStatus;
}

export interface SubscriptionSummaryDto {
    count: number;
    activeCount: number;
    pausedCount: number;
    overdueCount: number;
    upcomingCount: number;
    monthlyEstimate: number;
    annualEstimate: number;
}

export class SubscriptionView {
    public readonly subscription: Subscription;
    public readonly now: Date;

    constructor(subscription: Subscription, now: Date = new Date()) {
        this.subscription = subscription;
        this.now = now;
    }

    get daysUntil(): number {
        return this.subscription.DaysUntil(this.now);
    }
    get status(): SubscriptionStatus {
        return this.subscription.Status(this.now);
    }
    get monthlyCost(): number {
        return this.subscription.monthlyCost;
    }
    get annualCost(): number {
        return this.subscription.annualCost;
    }

    // cuenta como proximo si el cobro cae dentro de los siguientes 30 dias
    get isUpcoming(): boolean {
        return this.status !== "paused" && 
            this.daysUntil >= 0 && this.daysUntil <= 30;
    }

    toDto(): SubscriptionViewDto {
        return {
            ...this.subscription.toDto(), 
            monthlyCost: Money.fromCents(this.monthlyCost), 
            annualCost: Money.fromCents(this.annualCost), 
            daysUntil: this.daysUntil, 
            status: this.status
        };
    }
}
