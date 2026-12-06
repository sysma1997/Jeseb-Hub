import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import { Base } from "../../shared/domain/Base";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { MessageBuilder } from "../../shared/domain/MessageBuilder";
import { Money } from "../../shared/domain/Money";

dayjs.extend(dayjsUtc);

export class SavingsContribution implements Base {
    private readonly translator: TranslatorRepository;

    public readonly date: Date;
    // importe del aporte en centavos enteros
    public readonly amount: number;
    public readonly idGoal: string;
    public readonly note?: string | undefined;

    public readonly id?: string | undefined;
    public readonly idUser?: string | undefined;
    public readonly createdAt?: Date | undefined;

    constructor(translator: TranslatorRepository, 
        date: Date, 
        amount: number, 
        idGoal: string, 
        id?: string | undefined, 
        idUser?: string | undefined, 
        note?: string | undefined, 
        createdAt?: Date | undefined) {
        this.translator = translator;

        const message = new MessageBuilder();
        if (!idGoal) message.add(translator.translate("savings.errors.goalRequired"));
        if (!Number.isSafeInteger(amount) || amount <= 0) 
            message.add(translator.translate("savings.errors.contributionAmountRequired"));
        if (!date || !(date instanceof Date) || Number.isNaN(date.getTime())) 
            message.add(translator.translate("savings.errors.contributionDateInvalid"));

        if (message.toString()) throw new Error(message.toString());

        this.date = date;
        this.amount = amount;
        this.idGoal = idGoal;
        this.note = note?.trim() || undefined;

        this.id = id;
        this.idUser = idUser;
        this.createdAt = createdAt;
    }

    static FromDto(translator: TranslatorRepository, dto: SavingsContributionDto): SavingsContribution {
        const date: Date = dayjs.utc(dto.date).toDate();
        const createdAt: Date | undefined = (dto.createdAt) ? 
            dayjs.utc(dto.createdAt).toDate() : undefined;

        return new SavingsContribution(translator, date, 
            Money.toCents(dto.amount as any), dto.idGoal, 
            dto.id, dto.idUser, dto.note, createdAt);
    }

    toDto(): SavingsContributionDto {
        const dto: SavingsContributionDto = {
            date: dayjs.utc(this.date).format("YYYY-MM-DDTHH:mm:ss[Z]"), 
            amount: Money.fromCents(this.amount), 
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
