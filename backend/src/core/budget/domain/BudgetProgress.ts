import { Budget } from "./Budget";
import type { BudgetStatus } from "./Budget";
import { Money } from "../../shared/domain/Money";

// gasto agregado por categoria para un periodo; siempre en centavos enteros
export interface CategorySpending {
    category: string;
    spent: number;
    transactionCount: number;
}

export class BudgetProgress {
    constructor(public readonly budget: Budget, 
        public readonly spent: number, 
        public readonly transactionCount: number) {}

    get remaining(): number {
        return this.budget.amount - this.spent;
    }
    get percent(): number {
        if (this.budget.amount <= 0) return 0;

        return Math.round((this.spent * 100) / this.budget.amount);
    }
    get status(): BudgetStatus {
        return Budget.GetStatus(this.spent, this.budget.amount, this.budget.alertPercent);
    }

    toDto(): BudgetProgressDto {
        return {
            id: this.budget.id!, 
            category: this.budget.category, 
            period: this.budget.period, 
            amount: Money.fromCents(this.budget.amount), 
            spent: Money.fromCents(this.spent), 
            remaining: Money.fromCents(this.remaining), 
            percent: this.percent, 
            status: this.status, 
            alertPercent: this.budget.alertPercent, 
            transactionCount: this.transactionCount
        };
    }
}

export interface BudgetProgressDto {
    id: string;
    category: string;
    period: string;
    amount: number;
    spent: number;
    remaining: number;
    percent: number;
    status: BudgetStatus;
    alertPercent: number;
    transactionCount: number;
}

export interface BudgetSummary {
    totalAmount: number;
    totalSpent: number;
    totalRemaining: number;
    unbudgetedSpent: number;
    count: number;
    nearCount: number;
    exceededCount: number;
}

export interface BudgetSummaryDto {
    period: string;
    totalAmount: number;
    totalSpent: number;
    totalRemaining: number;
    unbudgetedSpent: number;
    count: number;
    nearCount: number;
    exceededCount: number;
}
