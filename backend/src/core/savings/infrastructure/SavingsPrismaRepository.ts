import { PrismaClient } from "../../../generated/prisma/client";
import { v4 as Uuid } from "uuid";

import { SavingsGoal } from "../domain/SavingsGoal";
import { SavingsContribution } from "../domain/SavingsContribution";
import { SavingsRepository } from "../domain/SavingsRepository";
import type { SavingsTotal } from "../domain/SavingsProgress";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { Money } from "../../shared/domain/Money";

export class SavingsPrismaRepository implements SavingsRepository {
    private readonly prisma: PrismaClient;
    private readonly translator: TranslatorRepository;

    constructor(prisma: PrismaClient, translator: TranslatorRepository) {
        this.prisma = prisma;
        this.translator = translator;
    }

    private parse(row: any): SavingsGoal {
        return SavingsGoal.FromDto(this.translator, {
            ...row, 
            targetDate: row.targetDate ?? undefined, 
            createdAt: row.createdAt ?? undefined, 
            updatedAt: row.updatedAt ?? undefined
        });
    }
    private parseContribution(row: any): SavingsContribution {
        return SavingsContribution.FromDto(this.translator, {
            ...row, 
            note: row.note ?? undefined, 
            createdAt: row.createdAt ?? undefined
        });
    }

    async add(goal: SavingsGoal): Promise<void> {
        await this.prisma.savingsGoal.create({
            data: {
                id: goal.id ?? Uuid(), 
                idUser: goal.idUser!, 
                name: goal.name, 
                targetAmount: Money.toDecimalString(goal.targetAmount), 
                targetDate: goal.targetDate ?? null
            }
        });
    }
    async update(goal: SavingsGoal): Promise<void> {
        const result = await this.prisma.savingsGoal.updateMany({
            where: { idUser: goal.idUser!, id: goal.id! }, 
            data: {
                name: goal.name, 
                targetAmount: Money.toDecimalString(goal.targetAmount), 
                targetDate: goal.targetDate ?? null
            }
        });
        if (result.count === 0)
            throw new Error(this.translator.translate("savings.errors.notFound"));
    }
    async delete(idUser: string, id: string): Promise<void> {
        const result = await this.prisma.savingsGoal.deleteMany({
            where: { idUser, id }
        });
        if (result.count === 0)
            throw new Error(this.translator.translate("savings.errors.notFound"));
    }

    async get(idUser: string, id: string): Promise<SavingsGoal> {
        const goal = await this.prisma.savingsGoal.findFirst({
            where: { idUser, id }
        });
        if (!goal) throw new Error(this.translator.translate("savings.errors.notFound"));

        return this.parse(goal);
    }
    async getList(idUser: string): Promise<SavingsGoal[]> {
        const goals = await this.prisma.savingsGoal.findMany({
            where: { idUser }, 
            orderBy: { createdAt: "desc" }
        });

        return goals.map(goal => this.parse(goal));
    }

    async getTotals(idUser: string): Promise<SavingsTotal[]> {
        const grouped = await this.prisma.savingsContribution.groupBy({
            by: ["idGoal"], 
            where: { idUser }, 
            _sum: { amount: true }, 
            _count: { id: true }
        });

        return grouped.map(item => ({
            idGoal: item.idGoal, 
            saved: Money.fromDecimal(item._sum.amount), 
            contributionCount: item._count.id
        }));
    }

    async addContribution(contribution: SavingsContribution): Promise<void> {
        await this.prisma.savingsContribution.create({
            data: {
                id: contribution.id ?? Uuid(), 
                idUser: contribution.idUser!, 
                idGoal: contribution.idGoal, 
                amount: Money.toDecimalString(contribution.amount), 
                date: contribution.date, 
                note: contribution.note ?? null
            }
        });
    }
    async deleteContribution(idUser: string, idGoal: string, id: string): Promise<void> {
        const result = await this.prisma.savingsContribution.deleteMany({
            where: { idUser, idGoal, id }
        });
        if (result.count === 0)
            throw new Error(this.translator.translate("savings.errors.contributionNotFound"));
    }
    async getContributions(idUser: string, idGoal: string): Promise<SavingsContribution[]> {
        const contributions = await this.prisma.savingsContribution.findMany({
            where: { idUser, idGoal }, 
            orderBy: [{ date: "desc" }, { createdAt: "desc" }]
        });

        return contributions.map(contribution => this.parseContribution(contribution));
    }
}
