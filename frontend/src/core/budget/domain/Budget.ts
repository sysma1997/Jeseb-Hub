import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import type { Base } from "../../shared/domain/Base";
import { Money } from "../../shared/domain/Money";

dayjs.extend(dayjsUtc);

export type BudgetStatus = "ok" | "near" | "exceeded";

export class Budget implements Base {
    public readonly category: string;
    // periodo mensual UTC en formato YYYY-MM
    public readonly period: string;
    // monto limite en decimales, como viaja por la API
    public readonly amount: number;
    public readonly alertPercent: number;

    public readonly id?: string | undefined;
    public readonly idUser?: string | undefined;
    public readonly createdAt?: Date | undefined;
    public readonly updatedAt?: Date | undefined;

    constructor(category: string, 
        period: string, 
        amount: number, 
        alertPercent: number = 80, 
        id?: string | undefined, 
        idUser?: string | undefined, 
        createdAt?: Date | undefined, 
        updatedAt?: Date | undefined) {
        if (!category) throw new Error("The category is required.");
        if (!Budget.IsValidPeriod(period)) throw new Error("The period must have the format YYYY-MM.");
        if (typeof amount !== "number" || Number.isNaN(amount) || amount <= 0)
            throw new Error("The budget amount must be greater than 0.");
        if (!Number.isSafeInteger(alertPercent) || alertPercent < 1 || alertPercent > 100)
            throw new Error("The alert percentage must be a whole number between 1 and 100.");

        this.category = category;
        this.period = period;
        this.amount = Money.fromCents(Money.toCents(amount));
        this.alertPercent = alertPercent;

        this.id = id;
        this.idUser = idUser;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    static IsValidPeriod(period: string): boolean {
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return false;

        const date = dayjs.utc(`${period}-01`);
        return date.isValid() && date.format("YYYY-MM") === period;
    }
    static CurrentPeriod(now: Date = new Date()): string {
        return dayjs.utc(now).format("YYYY-MM");
    }
    static GetStatus(spent: number, amount: number, alertPercent: number): BudgetStatus {
        if (spent >= amount) return "exceeded";
        if (spent * 100 >= amount * alertPercent) return "near";

        return "ok";
    }

    static FromDto(dto: BudgetDto): Budget {
        const createdAt = (dto.createdAt) ? dayjs.utc(dto.createdAt).toDate() : undefined;
        const updatedAt = (dto.updatedAt) ? dayjs.utc(dto.updatedAt).toDate() : undefined;

        return new Budget(dto.category, dto.period, Number(dto.amount), 
            dto.alertPercent ?? 80, 
            dto.id, dto.idUser, 
            createdAt, updatedAt);
    }

    setCategory(category: string): Budget {
        return new Budget(category, this.period, this.amount, this.alertPercent, 
            this.id, this.idUser, this.createdAt, this.updatedAt);
    }
    setPeriod(period: string): Budget {
        return new Budget(this.category, period, this.amount, this.alertPercent, 
            this.id, this.idUser, this.createdAt, this.updatedAt);
    }
    setAmount(amount: number): Budget {
        return new Budget(this.category, this.period, amount, this.alertPercent, 
            this.id, this.idUser, this.createdAt, this.updatedAt);
    }
    setAlertPercent(alertPercent: number): Budget {
        return new Budget(this.category, this.period, this.amount, alertPercent, 
            this.id, this.idUser, this.createdAt, this.updatedAt);
    }

    toDto(): BudgetDto {
        const dto: BudgetDto = {
            category: this.category, 
            period: this.period, 
            amount: this.amount, 
            alertPercent: this.alertPercent
        };

        if (this.id) dto.id = this.id;
        if (this.idUser) dto.idUser = this.idUser;
        if (this.createdAt) dto.createdAt = dayjs.utc(this.createdAt).format("YYYY-MM-DDTHH:mm:ss[Z]");
        if (this.updatedAt) dto.updatedAt = dayjs.utc(this.updatedAt).format("YYYY-MM-DDTHH:mm:ss[Z]");

        return dto;
    }
    toString(): string {
        return JSON.stringify(this.toDto());
    }
}

export interface BudgetDto {
    category: string;
    period: string;
    amount: number;
    alertPercent: number;

    id?: string;
    idUser?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface BudgetProgress {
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
    period: string;
    totalAmount: number;
    totalSpent: number;
    totalRemaining: number;
    unbudgetedSpent: number;
    count: number;
    nearCount: number;
    exceededCount: number;
}

export interface BudgetList {
    list: BudgetProgress[];
    summary: BudgetSummary;
}
