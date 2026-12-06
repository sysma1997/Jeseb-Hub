import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import { Base } from "../../shared/domain/Base";
import { User, UserDto } from "../../user/domain/User";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { Money } from "../../shared/domain/Money";
import { MessageBuilder } from "../../shared/domain/MessageBuilder";

dayjs.extend(dayjsUtc);

export type BudgetStatus = "ok" | "near" | "exceeded";

export class Budget implements Base {
    private readonly translator: TranslatorRepository;

    public readonly category: string;
    // periodo mensual UTC en formato YYYY-MM
    public readonly period: string;
    // monto limite en centavos enteros
    public readonly amount: number;
    // porcentaje del limite a partir del cual se marca como "cerca"
    public readonly alertPercent: number;

    public readonly id?: string | undefined;
    public readonly idUser?: string | undefined;
    public readonly createdAt?: Date | undefined;
    public readonly updatedAt?: Date | undefined;
    public readonly user?: User | undefined;

    constructor(translator: TranslatorRepository, 
        category: string, 
        period: string, 
        amount: number, 
        alertPercent: number = 80, 
        id?: string | undefined, 
        idUser?: string | undefined, 
        createdAt?: Date | undefined, 
        updatedAt?: Date | undefined, 
        user?: User | undefined) {
        this.translator = translator;

        const message = new MessageBuilder();
        if (!category) message.add(translator.translate("budgets.errors.categoryRequired"));
        if (!period) message.add(translator.translate("budgets.errors.periodRequired"));
        else if (!Budget.IsValidPeriod(period)) 
            message.add(translator.translate("budgets.errors.periodInvalid"));
        if (!Number.isSafeInteger(amount) || amount <= 0) 
            message.add(translator.translate("budgets.errors.amountRequired"));
        if (!Number.isSafeInteger(alertPercent) || alertPercent < 1 || alertPercent > 100)
            message.add(translator.translate("budgets.errors.alertPercentInvalid"));

        if (message.toString()) throw new Error(message.toString());

        this.category = category;
        this.period = period;
        this.amount = amount;
        this.alertPercent = alertPercent;

        this.id = id;
        this.idUser = idUser;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.user = user;
    }

    static IsValidPeriod(period: string): boolean {
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return false;

        const date = dayjs.utc(`${period}-01`);
        return date.isValid() && date.format("YYYY-MM") === period;
    }
    static PeriodRange(period: string): { start: Date, end: Date } {
        if (!Budget.IsValidPeriod(period))
            throw new Error(`Invalid budget period: ${period}`);

        const date = dayjs.utc(`${period}-01`);

        return {
            start: date.startOf("month").toDate(), 
            end: date.endOf("month").toDate()
        };
    }
    static CurrentPeriod(now: Date = new Date()): string {
        return dayjs.utc(now).format("YYYY-MM");
    }
    static GetStatus(spent: number, amount: number, alertPercent: number): BudgetStatus {
        // comparaciones en centavos enteros para no depender de coma flotante
        if (spent >= amount) return "exceeded";
        if (spent * 100 >= amount * alertPercent) return "near";

        return "ok";
    }

    static FromDto(translator: TranslatorRepository, dto: BudgetDto): Budget {
        const amount: number = Money.toCents(dto.amount as any);
        const createdAt = (dto.createdAt) ? dayjs.utc(dto.createdAt).toDate() : undefined;
        const updatedAt = (dto.updatedAt) ? dayjs.utc(dto.updatedAt).toDate() : undefined;
        const user: User | undefined = (dto.user) ? User.FromDto(translator, dto.user) : undefined;

        return new Budget(translator, dto.category, dto.period, amount, 
            dto.alertPercent ?? 80, 
            dto.id, dto.idUser, 
            createdAt, updatedAt, 
            user);
    }

    setCategory(category: string): Budget {
        return new Budget(this.translator, category, this.period, this.amount, 
            this.alertPercent, 
            this.id, this.idUser, 
            this.createdAt, this.updatedAt, 
            this.user);
    }
    setPeriod(period: string): Budget {
        return new Budget(this.translator, this.category, period, this.amount, 
            this.alertPercent, 
            this.id, this.idUser, 
            this.createdAt, this.updatedAt, 
            this.user);
    }
    setAmount(amount: number): Budget {
        return new Budget(this.translator, this.category, this.period, amount, 
            this.alertPercent, 
            this.id, this.idUser, 
            this.createdAt, this.updatedAt, 
            this.user);
    }
    setAlertPercent(alertPercent: number): Budget {
        return new Budget(this.translator, this.category, this.period, this.amount, 
            alertPercent, 
            this.id, this.idUser, 
            this.createdAt, this.updatedAt, 
            this.user);
    }

    toDto(): BudgetDto {
        const dto: BudgetDto = {
            category: this.category, 
            period: this.period, 
            amount: Money.fromCents(this.amount), 
            alertPercent: this.alertPercent
        };

        if (this.id) dto.id = this.id;
        if (this.idUser) dto.idUser = this.idUser;
        if (this.createdAt) dto.createdAt = dayjs.utc(this.createdAt).format("YYYY-MM-DDTHH:mm:ss[Z]");
        if (this.updatedAt) dto.updatedAt = dayjs.utc(this.updatedAt).format("YYYY-MM-DDTHH:mm:ss[Z]");
        if (this.user) dto.user = this.user.toDto();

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

    user?: UserDto;
}
