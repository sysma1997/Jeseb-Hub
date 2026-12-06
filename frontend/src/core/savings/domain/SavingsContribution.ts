import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import type { Base } from "../../shared/domain/Base";
import { Money } from "../../shared/domain/Money";

dayjs.extend(dayjsUtc);

export class SavingsContribution implements Base {
    public readonly date: Date;
    // importe del aporte en decimales, como viaja por la API
    public readonly amount: number;
    public readonly idGoal: string;
    public readonly note?: string | undefined;

    public readonly id?: string | undefined;
    public readonly idUser?: string | undefined;
    public readonly createdAt?: Date | undefined;

    constructor(date: Date, 
        amount: number, 
        idGoal: string, 
        id?: string | undefined, 
        idUser?: string | undefined, 
        note?: string | undefined, 
        createdAt?: Date | undefined) {
        if (!idGoal) throw new Error("The savings goal is required.");
        if (!(date instanceof Date) || Number.isNaN(date.getTime()))
            throw new Error("The contribution date is not valid.");
        if (typeof amount !== "number" || Number.isNaN(amount) || amount <= 0)
            throw new Error("The contribution must be greater than 0.");

        this.date = date;
        this.amount = Money.fromCents(Money.toCents(amount));
        this.idGoal = idGoal;
        this.note = note?.trim() || undefined;

        this.id = id;
        this.idUser = idUser;
        this.createdAt = createdAt;
    }

    static FromDto(dto: SavingsContributionDto): SavingsContribution {
        const date = dayjs.utc(dto.date).toDate();
        const createdAt = (dto.createdAt) ? 
            dayjs.utc(dto.createdAt).toDate() : undefined;

        return new SavingsContribution(date, Number(dto.amount), dto.idGoal, 
            dto.id, dto.idUser, dto.note, createdAt);
    }

    toDto(): SavingsContributionDto {
        const dto: SavingsContributionDto = {
            date: dayjs.utc(this.date).format("YYYY-MM-DDTHH:mm:ss[Z]"), 
            amount: this.amount, 
            idGoal: this.idGoal
        };

        if (this.id) dto.id = this.id;
        if (this.idUser) dto.idUser = this.idUser;
        if (this.note) dto.note = this.note;
        if (this.createdAt) 
            dto.createdAt = dayjs.utc(this.createdAt).format("YYYY-MM-DDTHH:mm:ss[Z]");

        return dto;
    }
    toString(): string {
        return JSON.stringify(this.toDto());
    }
}

export interface SavingsContributionDto {
    date: string;
    amount: number;
    idGoal: string;
    note?: string;

    id?: string;
    idUser?: string;
    createdAt?: string;
}
