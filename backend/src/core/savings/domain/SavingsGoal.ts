import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import { Base } from "../../shared/domain/Base";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { MessageBuilder } from "../../shared/domain/MessageBuilder";
import { Money } from "../../shared/domain/Money";

dayjs.extend(dayjsUtc);

export class SavingsGoal implements Base {
    private readonly translator: TranslatorRepository;

    public readonly name: string;
    // monto objetivo en centavos enteros
    public readonly targetAmount: number;
    // fecha objetivo opcional, normalizada en UTC
    public readonly targetDate?: Date | undefined;

    public readonly id?: string | undefined;
    public readonly idUser?: string | undefined;
    public readonly createdAt?: Date | undefined;
    public readonly updatedAt?: Date | undefined;

    constructor(translator: TranslatorRepository, 
        name: string, 
        targetAmount: number, 
        targetDate?: Date | undefined, 
        id?: string | undefined, 
        idUser?: string | undefined, 
        createdAt?: Date | undefined, 
        updatedAt?: Date | undefined) {
        this.translator = translator;

        const cleanName: string = String(name ?? "").trim();
        const message = new MessageBuilder();
        if (!cleanName) message.add(translator.translate("savings.errors.nameRequired"));
        if (!Number.isSafeInteger(targetAmount) || targetAmount <= 0) 
            message.add(translator.translate("savings.errors.targetAmountRequired"));
        if (targetDate && 
            (!(targetDate instanceof Date) || Number.isNaN(targetDate.getTime()))) 
            message.add(translator.translate("savings.errors.targetDateInvalid"));

        if (message.toString()) throw new Error(message.toString());

        this.name = cleanName;
        this.targetAmount = targetAmount;
        this.targetDate = targetDate;

        this.id = id;
        this.idUser = idUser;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    static FromDto(translator: TranslatorRepository, dto: SavingsGoalDto): SavingsGoal {
        const targetDate: Date | undefined = (dto.targetDate) ? 
            dayjs.utc(dto.targetDate).toDate() : undefined;
        const createdAt: Date | undefined = (dto.createdAt) ? 
            dayjs.utc(dto.createdAt).toDate() : undefined;
        const updatedAt: Date | undefined = (dto.updatedAt) ? 
            dayjs.utc(dto.updatedAt).toDate() : undefined;

        return new SavingsGoal(translator, dto.name, 
            Money.toCents(dto.targetAmount as any), 
            targetDate, dto.id, dto.idUser, 
            createdAt, updatedAt);
    }

    toDto(): SavingsGoalDto {
        const dto: SavingsGoalDto = {
            name: this.name, 
            targetAmount: Money.fromCents(this.targetAmount)
        };

        if (this.targetDate) 
            dto.targetDate = dayjs.utc(this.targetDate).format("YYYY-MM-DDTHH:mm:ss[Z]");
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
    targetDate?: string;

    id?: string;
    idUser?: string;
    createdAt?: string;
    updatedAt?: string;
}
