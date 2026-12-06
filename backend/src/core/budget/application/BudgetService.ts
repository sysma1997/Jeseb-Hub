import { Budget } from "../domain/Budget";
import { BudgetProgress } from "../domain/BudgetProgress";
import type { BudgetProgressDto, BudgetSummaryDto } from "../domain/BudgetProgress";
import { BudgetRepository } from "../domain/BudgetRepository";
import { CategoryRepository } from "../../category/domain/CategoryRepository";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { Money } from "../../shared/domain/Money";

export interface BudgetListDto {
    list: BudgetProgressDto[];
    summary: BudgetSummaryDto;
}

export class BudgetService {
    private readonly repository: BudgetRepository;
    private readonly categories: CategoryRepository;
    private readonly translator: TranslatorRepository;

    constructor(repository: BudgetRepository, 
        categories: CategoryRepository, 
        translator: TranslatorRepository) {
        this.repository = repository;
        this.categories = categories;
        this.translator = translator;
    }

    private async validateCategory(idUser: string, category: string): Promise<void> {
        const exists = await this.categories.search(idUser, category);
        if (!exists) 
            throw new Error(this.translator.translate("budgets.errors.categoryNotFound", { category }));
    }

    async add(budget: Budget): Promise<void> {
        await this.validateCategory(budget.idUser!, budget.category);

        const exists = await this.repository.getByCategory(
            budget.idUser!, budget.category, budget.period);
        if (exists) 
            throw new Error(this.translator.translate("budgets.errors.alreadyExists", {
                category: budget.category, 
                period: budget.period
            }));

        await this.repository.add(budget);
    }

    async update(budget: Budget): Promise<void> {
        await this.validateCategory(budget.idUser!, budget.category);

        const exists = await this.repository.getByCategory(
            budget.idUser!, budget.category, budget.period);
        if (exists && exists.id !== budget.id)
            throw new Error(this.translator.translate("budgets.errors.alreadyExists", {
                category: budget.category, 
                period: budget.period
            }));

        await this.repository.update(budget);
    }

    async delete(idUser: string, id: string): Promise<void> {
        await this.repository.delete(idUser, id);
    }
    async get(idUser: string, id: string): Promise<Budget> {
        return this.repository.get(idUser, id);
    }

    async getProgress(idUser: string, period: string): Promise<BudgetListDto> {
        const budgets: Budget[] = await this.repository.getList(idUser, period);
        const spending = await this.repository.getSpending(idUser, period);
        const spendingByCategory = new Map(spending.map(item => [item.category, item]));

        const progress: BudgetProgress[] = budgets.map(budget => {
            const item = spendingByCategory.get(budget.category);

            return new BudgetProgress(budget, item?.spent ?? 0, item?.transactionCount ?? 0);
        });

        let totalAmount = 0;
        let totalSpent = 0;
        let nearCount = 0;
        let exceededCount = 0;
        for (const item of progress) {
            totalAmount += item.budget.amount;
            totalSpent += item.spent;
            if (item.status === "near") nearCount++;
            else if (item.status === "exceeded") exceededCount++;
        }

        const budgetedCategories = new Set(budgets.map(budget => budget.category));
        const unbudgetedSpent = spending
            .filter(item => !budgetedCategories.has(item.category))
            .reduce((sum, item) => sum + item.spent, 0);

        return {
            list: progress.map(item => item.toDto()), 
            summary: {
                period, 
                totalAmount: Money.fromCents(totalAmount), 
                totalSpent: Money.fromCents(totalSpent), 
                totalRemaining: Money.fromCents(totalAmount - totalSpent), 
                unbudgetedSpent: Money.fromCents(unbudgetedSpent), 
                count: budgets.length, 
                nearCount, 
                exceededCount
            }
        };
    }

    async copy(idUser: string, fromPeriod: string, toPeriod: string): Promise<number> {
        if (!Budget.IsValidPeriod(fromPeriod) || !Budget.IsValidPeriod(toPeriod))
            throw new Error(this.translator.translate("budgets.errors.periodInvalid"));
        if (fromPeriod === toPeriod)
            throw new Error(this.translator.translate("budgets.errors.samePeriod"));

        const source: Budget[] = await this.repository.getList(idUser, fromPeriod);
        if (source.length === 0)
            throw new Error(this.translator.translate("budgets.errors.noBudgetsToCopy", {
                period: fromPeriod
            }));

        const target: Budget[] = await this.repository.getList(idUser, toPeriod);
        const existingCategories = new Set(target.map(budget => budget.category));
        const copies: Budget[] = source
            .filter(budget => !existingCategories.has(budget.category))
            .map(budget => new Budget(this.translator, 
                budget.category, toPeriod, budget.amount, budget.alertPercent, 
                undefined, idUser));

        return this.repository.addMany(copies);
    }
}
