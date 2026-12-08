import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import { Base } from "../../shared/domain/Base";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { MessageBuilder } from "../../shared/domain/MessageBuilder";
import { Money } from "../../shared/domain/Money";

dayjs.extend(dayjsUtc);

export type SubscriptionFrequency = "weekly" | "biweekly" | "monthly" | 
    "quarterly" | "semiannual" | "yearly";
export type SubscriptionStatus = "paused" | "overdue" | "today" | "upcoming";

export const SubscriptionFrequencies: SubscriptionFrequency[] = [
    "weekly", "biweekly", "monthly", "quarterly", "semiannual", "yearly"
];

// numero de cobros por ano para cada frecuencia. El costo mensual se deriva
// de aqui con aritmetica entera y un unico redondeo a centavos.
const AnnualCharges: Record<SubscriptionFrequency, number> = {
    weekly: 52, 
    biweekly: 26, 
    monthly: 12, 
    quarterly: 4, 
    semiannual: 2, 
    yearly: 1
};

// duracion de cada periodo de cobro. Se usa para adelantar la proxima fecha
// cuando el usuario marca el cobro actual como pagado.
const FrequencySteps: Record<SubscriptionFrequency,
    readonly [number, "week" | "month" | "year"]> = {
    weekly: [1, "week"],
    biweekly: [2, "week"],
    monthly: [1, "month"],
    quarterly: [3, "month"],
    semiannual: [6, "month"],
    yearly: [1, "year"]
};

export class Subscription implements Base {
    private readonly translator: TranslatorRepository;

    public readonly name: string;
    // monto de cada cobro en centavos enteros
    public readonly amount: number;
    public readonly frequency: SubscriptionFrequency;
    public readonly category: string;
    // proximo cobro normalizado en UTC
    public readonly nextChargeDate: Date;
    public readonly active: boolean;
    // null/undefined = sin recordatorio
    public readonly reminderDaysBefore?: number | undefined;
    public readonly notes?: string | undefined;

    public readonly id?: string | undefined;
    public readonly idUser?: string | undefined;
    public readonly createdAt?: Date | undefined;
    public readonly updatedAt?: Date | undefined;

    constructor(translator: TranslatorRepository, 
        name: string, 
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
        this.translator = translator;

        const cleanName: string = String(name ?? "").trim();
        const cleanCategory: string = String(category ?? "").trim();
        const cleanNotes: string | undefined = (notes === undefined || notes === null) ? 
            undefined : String(notes).trim() || undefined;

        const message = new MessageBuilder();
        if (!cleanName) 
            message.add(translator.translate("subscriptions.errors.nameRequired"));
        if (!Number.isSafeInteger(amount) || amount <= 0) 
            message.add(translator.translate("subscriptions.errors.amountRequired"));
        if (!Subscription.IsValidFrequency(frequency)) 
            message.add(translator.translate("subscriptions.errors.frequencyInvalid"));
        if (!cleanCategory) 
            message.add(translator.translate("subscriptions.errors.categoryRequired"));
        if (!(nextChargeDate instanceof Date) || 
            Number.isNaN(nextChargeDate.getTime()))
            message.add(translator.translate("subscriptions.errors.nextChargeDateInvalid"));
        if (reminderDaysBefore !== undefined && reminderDaysBefore !== null && 
            (!Number.isSafeInteger(reminderDaysBefore) || 
                reminderDaysBefore < 0 || reminderDaysBefore > 365))
            message.add(translator.translate("subscriptions.errors.reminderDaysInvalid"));

        if (message.toString()) throw new Error(message.toString());

        this.name = cleanName;
        this.amount = amount;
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

    static IsValidFrequency(value: any): value is SubscriptionFrequency {
        return SubscriptionFrequencies.includes(value);
    }

    // cobros estimados por ano, siempre en centavos enteros
    get annualCost(): number {
        return this.amount * AnnualCharges[this.frequency];
    }

    // costo mensual estimado: se reparte el costo anual entre 12 meses
    get monthlyCost(): number {
        return Math.round(this.annualCost / 12);
    }

    DaysUntil(now: Date = new Date()): number {
        return dayjs.utc(this.nextChargeDate).startOf("day")
            .diff(dayjs.utc(now).startOf("day"), "day");
    }

    Status(now: Date = new Date()): SubscriptionStatus {
        if (!this.active) return "paused";

        const days: number = this.DaysUntil(now);
        if (days < 0) return "overdue";
        if (days === 0) return "today";

        return "upcoming";
    }

    // siguiente fecha de cobro cuando se registra el pago actual. Siempre
    // avanza al menos un periodo y sigue avanzando si quedaron varios cobros
    // vencidos, conservando el dia programado original.
    NextChargeDateAfterPayment(now: Date = new Date()): Date {
        const start = dayjs.utc(this.nextChargeDate).startOf("day");
        const today = dayjs.utc(now).startOf("day");
        const [step, unit] = FrequencySteps[this.frequency];

        let cycles = 1;
        let candidate = start.add(step, unit);
        while (!candidate.isAfter(today, "day")) {
            cycles++;
            candidate = start.add(step * cycles, unit);
        }

        return candidate.startOf("day").toDate();
    }

    static FromDto(translator: TranslatorRepository, 
        dto: SubscriptionDto): Subscription {
        const nextChargeDate: Date = dayjs.utc(dto.nextChargeDate).toDate();
        const createdAt: Date | undefined = (dto.createdAt) ? 
            dayjs.utc(dto.createdAt).toDate() : undefined;
        const updatedAt: Date | undefined = (dto.updatedAt) ? 
            dayjs.utc(dto.updatedAt).toDate() : undefined;

        return new Subscription(translator, 
            dto.name, 
            Money.toCents(dto.amount as any), 
            dto.frequency as SubscriptionFrequency, 
            dto.category, 
            nextChargeDate, 
            dto.active ?? true, 
            dto.reminderDaysBefore, 
            dto.notes, 
            dto.id, 
            dto.idUser, 
            createdAt, 
            updatedAt);
    }

    toDto(): SubscriptionDto {
        const dto: SubscriptionDto = {
            name: this.name, 
            amount: Money.fromCents(this.amount), 
            frequency: this.frequency, 
            category: this.category, 
            nextChargeDate: dayjs.utc(this.nextChargeDate).format("YYYY-MM-DDTHH:mm:ss[Z]"), 
            active: this.active
        };

        if (this.reminderDaysBefore !== undefined) 
            dto.reminderDaysBefore = this.reminderDaysBefore;
        if (this.notes) dto.notes = this.notes;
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
    reminderDaysBefore?: number;
    notes?: string;

    id?: string;
    idUser?: string;
    createdAt?: string;
    updatedAt?: string;
}
