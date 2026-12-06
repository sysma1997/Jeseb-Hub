import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import type { Base } from "../../shared/domain/Base";
import { Money } from "../../shared/domain/Money";

dayjs.extend(dayjsUtc);

export type SavingsStatus = "active" | "completed";

export class SavingsGoal implements Base {
    public readonly name: string;
    // monto objetivo en decimales, como viaja por la API
    public readonly targetAmount: number;
    // fecha objetivo opcional
    public readonly targetDate?: Date | undefined;

    public readonly id?: string | undefined;
    public readonly idUser?: string | undefined;
    public readonly createdAt?: Date | undefined;
    public readonly updatedAt?: Date | undefined;

    constructor(name: string, 
        targetAmount: number, 
        targetDate?: Date | undefined, 
        id?: string | undefined, 
        idUser?: string | undefined, 
        createdAt?: Date | undefined, 
        updatedAt?: Date | undefined) {
        const cleanName: string = String(name ?? "").trim();
        if (!cleanName) throw new Error("The goal name is required.");
        if (typeof targetAmount !== "number" || Number.isNaN(targetAmount) || targetAmount <= 0)
            throw new Error("The target amount must be greater than 0.");
        if (targetDate && 
            (!(targetDate instanceof Date) || Number.isNaN(targetDate.getTime())))
            throw new Error("The target date is not valid.");

        this.name = cleanName;
        this.targetAmount = Money.fromCents(Money.toCents(targetAmount));
        this.targetDate = targetDate;

        this.id = id;
        this.idUser = idUser;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    static FromDto(dto: SavingsGoalDto): SavingsGoal {
        const targetDate = (dto.targetDate) ? 
            dayjs.utc(dto.targetDate).toDate() : undefined;
        const createdAt = (dto.createdAt) ? 
            dayjs.utc(dto.createdAt).toDate() : undefined;
        const updatedAt = (dto.updatedAt) ? 
            dayjs.utc(dto.updatedAt).toDate() : undefined;

        return new SavingsGoal(dto.name, Number(dto.targetAmount), 
            targetDate, dto.id, dto.idUser, createdAt, updatedAt);
    }

    toDto(): SavingsGoalDto {
        const dto: SavingsGoalDto = {
            name: this.name, 
            targetAmount: this.targetAmount, 
            // se envia null de forma explicita para poder borrar la fecha al editar
            targetDate: (this.targetDate) ? 
                dayjs.utc(this.targetDate).format("YYYY-MM-DDTHH:mm:ss[Z]") : null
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

export interface SavingsGoalDto {
    name: string;
    targetAmount: number;
    targetDate?: string | null;

    id?: string;
    idUser?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface SavingsGoalProgress {
    id: string;
    name: string;
    targetAmount: number;
    saved: number;
    remaining: number;
    percent: number;
    status: SavingsStatus;
    contributionCount: number;
    targetDate?: string;
}

export interface SavingsSummary {
    count: number;
    activeCount: number;
    completedCount: number;
    totalTarget: number;
    totalSaved: number;
    totalRemaining: number;
}

export interface SavingsList {
    list: SavingsGoalProgress[];
    summary: SavingsSummary;
}
