import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import type { Base } from "../../shared/domain/Base";
import { Money } from "../../shared/domain/Money";

dayjs.extend(dayjsUtc);

export type SubscriptionFrequency = "weekly" | "biweekly" | "monthly" | 
    "quarterly" | "semiannual" | "yearly";
export type SubscriptionStatus = "paused" | "overdue" | "today" | "upcoming";

export const SubscriptionFrequencies: SubscriptionFrequency[] = [
    "weekly", "biweekly", "monthly", "quarterly", "semiannual", "yearly"
];

// El pago se puede registrar desde que empieza la ventana de recordatorio,
// no solo el dia del cobro. Sin recordatorio se conserva el comportamiento
// anterior: solo hoy o vencida.
export type MarkPaidCandidate = Pick<SubscriptionViewDto,
    "active" | "status" | "daysUntil" | "reminderDaysBefore">;

export const canMarkPaid = (subscription: MarkPaidCandidate): boolean => {
    if (!subscription.active) return false;
    if (subscription.status === "overdue" || subscription.status === "today")
        return true;
    if (subscription.reminderDaysBefore === undefined ||
        subscription.reminderDaysBefore === null)
        return false;

    return subscription.daysUntil >= 0 &&
        subscription.daysUntil <= subscription.reminderDaysBefore;
};

export class Subscription implements Base {
    public readonly name: string;
    // monto de cada cobro en decimales, como viaja por la API
    public readonly amount: number;
    public readonly frequency: SubscriptionFrequency;
    public readonly category: string;
    public readonly nextChargeDate: Date;
    public readonly active: boolean;
    public readonly reminderDaysBefore?: number | undefined;
    public readonly notes?: string | undefined;

    public readonly id?: string | undefined;
    public readonly idUser?: string | undefined;
    public readonly createdAt?: Date | undefined;
    public readonly updatedAt?: Date | undefined;

    constructor(name: string, 
        amount: number, 
        frequency: SubscriptionFrequency, 
        category: string, 
        nextChargeDate: Date, 
        active: boolean = true, 
        reminderDaysBefore?: number | undefined, 
        notes?: string | undefined, 
        id?: string | undefined, 
        idUser?: string | undefined, 
        createdAt?: Date | undefined, 
        updatedAt?: Date | undefined) {
        const cleanName: string = String(name ?? "").trim();
        const cleanCategory: string = String(category ?? "").trim();
        const cleanNotes: string | undefined = (notes === undefined || notes === null) ? 
            undefined : String(notes).trim() || undefined;

        if (!cleanName) throw new Error("The subscription name is required.");
        if (typeof amount !== "number" || Number.isNaN(amount) || amount <= 0)
            throw new Error("The subscription amount must be greater than 0.");
        if (!SubscriptionFrequencies.includes(frequency))
            throw new Error("The frequency is not valid.");
        if (!cleanCategory) throw new Error("The category is required.");
        if (!(nextChargeDate instanceof Date) || 
            Number.isNaN(nextChargeDate.getTime()))
            throw new Error("The next charge date is not valid.");
        if (reminderDaysBefore !== undefined && reminderDaysBefore !== null && 
            (!Number.isSafeInteger(reminderDaysBefore) || 
                reminderDaysBefore < 0 || reminderDaysBefore > 365))
            throw new Error("The reminder days must be a whole number between 0 and 365.");

        this.name = cleanName;
        this.amount = Money.fromCents(Money.toCents(amount));
        this.frequency = frequency;
        this.category = cleanCategory;
        this.nextChargeDate = dayjs.utc(nextChargeDate).startOf("day").toDate();
        this.active = Boolean(active);
        this.reminderDaysBefore = (reminderDaysBefore === undefined || 
            reminderDaysBefore === null) ? undefined : reminderDaysBefore;
        this.notes = cleanNotes;

        this.id = id;
        this.idUser = idUser;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    static FromDto(dto: SubscriptionDto): Subscription {
        const nextChargeDate = dayjs.utc(dto.nextChargeDate).toDate();
        const createdAt = (dto.createdAt) ? 
            dayjs.utc(dto.createdAt).toDate() : undefined;
        const updatedAt = (dto.updatedAt) ? 
            dayjs.utc(dto.updatedAt).toDate() : undefined;

        return new Subscription(dto.name, Number(dto.amount), 
            dto.frequency as SubscriptionFrequency, dto.category, 
            nextChargeDate, dto.active ?? true, 
            dto.reminderDaysBefore ?? undefined, dto.notes ?? undefined, 
            dto.id, dto.idUser, createdAt, updatedAt);
    }

    toDto(): SubscriptionDto {
        const dto: SubscriptionDto = {
            name: this.name, 
            amount: this.amount, 
            frequency: this.frequency, 
            category: this.category, 
            nextChargeDate: dayjs.utc(this.nextChargeDate)
                .format("YYYY-MM-DDTHH:mm:ss[Z]"), 
            active: this.active, 
            // null explicito para poder borrar el recordatorio al editar
            reminderDaysBefore: (this.reminderDaysBefore === undefined) ? 
                null : this.reminderDaysBefore, 
            notes: (this.notes === undefined) ? null : this.notes
        };

        if (this.id) dto.id = this.id;
        if (this.idUser) dto.idUser = this.idUser;
        if (this.createdAt) 
            dto.createdAt = dayjs.utc(this.createdAt).format("YYYY-MM-DDTHH:mm:ss[Z]");
        if (this.updatedAt) 
            dto.updatedAt = dayjs.utc(this.updatedAt).format("YYYY-MM-DDTHH:mm:ss[Z]");

        return dto;
    }

    toString(): string {
        return JSON.stringify(this.toDto());
    }
}

export interface SubscriptionDto {
    name: string;
    amount: number;
    frequency: SubscriptionFrequency | string;
    category: string;
    nextChargeDate: string;
    active?: boolean;
    reminderDaysBefore?: number | null;
    notes?: string | null;

    id?: string;
    idUser?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface SubscriptionViewDto extends SubscriptionDto {
    id: string;
    monthlyCost: number;
    annualCost: number;
    daysUntil: number;
    status: SubscriptionStatus;
}

export interface SubscriptionSummary {
    count: number;
    activeCount: number;
    pausedCount: number;
    overdueCount: number;
    upcomingCount: number;
    monthlyEstimate: number;
    annualEstimate: number;
}

export interface SubscriptionList {
    list: SubscriptionViewDto[];
    summary: SubscriptionSummary;
}
