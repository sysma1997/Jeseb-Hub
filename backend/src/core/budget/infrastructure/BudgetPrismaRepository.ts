import { PrismaClient } from "../../../generated/prisma/client";
import { v4 as Uuid } from "uuid";

import { Budget } from "../domain/Budget";
import { BudgetRepository } from "../domain/BudgetRepository";
import type { CategorySpending } from "../domain/BudgetProgress";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { Money } from "../../shared/domain/Money";

export class BudgetPrismaRepository implements BudgetRepository {
    private readonly prisma: PrismaClient;
    private readonly translator: TranslatorRepository;

    constructor(prisma: PrismaClient, translator: TranslatorRepository) {
        this.prisma = prisma;
        this.translator = translator;
    }

    private parse(row: any): Budget {
        return Budget.FromDto(this.translator, {
            ...row, 
            createdAt: row.createdAt ?? undefined, 
            updatedAt: row.updatedAt ?? undefined
        });
    }

    async add(budget: Budget): Promise<void> {
        await this.prisma.budget.create({
            data: {
                id: budget.id ?? Uuid(), 
                idUser: budget.idUser!, 
                category: budget.category, 
                period: budget.period, 
                amount: Money.toDecimalString(budget.amount), 
                alertPercent: budget.alertPercent
            }
        });
    }
    async addMany(budgets: Budget[]): Promise<number> {
        if (budgets.length === 0) return 0;

        const result = await this.prisma.budget.createMany({
            data: budgets.map(budget => ({
                id: budget.id ?? Uuid(), 
                idUser: budget.idUser!, 
                category: budget.category, 
                period: budget.period, 
                amount: Money.toDecimalString(budget.amount), 
                alertPercent: budget.alertPercent
            })), 
            skipDuplicates: true
        });

        return result.count;
    }
    async update(budget: Budget): Promise<void> {
        const result = await this.prisma.budget.updateMany({
            where: { idUser: budget.idUser!, id: budget.id! }, 
            data: {
                category: budget.category, 
                period: budget.period, 
                amount: Money.toDecimalString(budget.amount), 
                alertPercent: budget.alertPercent
            }
        });
        if (result.count === 0)
            throw new Error(this.translator.translate("budgets.errors.notFound"));
    }
    async delete(idUser: string, id: string): Promise<void> {
        const result = await this.prisma.budget.deleteMany({
            where: { idUser, id }
        });
        if (result.count === 0)
            throw new Error(this.translator.translate("budgets.errors.notFound"));
    }

    async get(idUser: string, id: string): Promise<Budget> {
        const budget = await this.prisma.budget.findFirst({
            where: { idUser, id }
        });
        if (!budget) throw new Error(this.translator.translate("budgets.errors.notFound"));

        return this.parse(budget);
    }
    async getByCategory(idUser: string, category: string, period: string): Promise<Budget | undefined> {
        const budget = await this.prisma.budget.findFirst({
            where: { idUser, category, period }
        });
        if (!budget) return undefined;

        return this.parse(budget);
    }
    async getList(idUser: string, period: string): Promise<Budget[]> {
        const budgets = await this.prisma.budget.findMany({
            where: { idUser, period }, 
            orderBy: { category: "asc" }
        });

        return budgets.map(budget => this.parse(budget));
    }

    async getSpending(idUser: string, period: string): Promise<CategorySpending[]> {
        const range = Budget.PeriodRange(period);
        const grouped = await this.prisma.transaction.groupBy({
            by: ["category"], 
            where: {
                idUser, 
                type: false, 
                isTransfer: false, 
                category: { not: null }, 
                date: {
                    gte: range.start, 
                    lte: range.end
                }
            }, 
            _sum: { value: true }, 
            _count: { id: true }
        });

        return grouped
            .filter(item => item.category !== null)
            .map(item => ({
                category: item.category!, 
                spent: Money.fromDecimal(item._sum.value), 
                transactionCount: item._count.id
            }));
    }

    async getActivePeriods(): Promise<Array<{ idUser: string; period: string }>> {
        const rows = await this.prisma.budget.findMany({
            select: { idUser: true, period: true }, 
            distinct: ["idUser", "period"]
        });

        return rows.map(row => ({ idUser: row.idUser, period: row.period }));
    }
}
