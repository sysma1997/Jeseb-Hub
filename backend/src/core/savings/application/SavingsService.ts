import { SavingsGoal } from "../domain/SavingsGoal";
import { SavingsContribution } from "../domain/SavingsContribution";
import { SavingsGoalProgress } from "../domain/SavingsProgress";
import type { SavingsGoalProgressDto, SavingsSummaryDto, SavingsTotal } from "../domain/SavingsProgress";
import { SavingsRepository } from "../domain/SavingsRepository";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { Money } from "../../shared/domain/Money";

export interface SavingsListDto {
    list: SavingsGoalProgressDto[];
    summary: SavingsSummaryDto;
}

export class SavingsService {
    private readonly repository: SavingsRepository;
    private readonly translator: TranslatorRepository;

    constructor(repository: SavingsRepository, translator: TranslatorRepository) {
        this.repository = repository;
        this.translator = translator;
    }

    async add(goal: SavingsGoal): Promise<void> {
        await this.repository.add(goal);
    }
    async update(goal: SavingsGoal): Promise<void> {
        await this.repository.update(goal);
    }
    async delete(idUser: string, id: string): Promise<void> {
        await this.repository.delete(idUser, id);
    }
    async get(idUser: string, id: string): Promise<SavingsGoal> {
        return this.repository.get(idUser, id);
    }

    async getProgress(idUser: string): Promise<SavingsListDto> {
        const goals: SavingsGoal[] = await this.repository.getList(idUser);
        const totals: SavingsTotal[] = await this.repository.getTotals(idUser);
        const totalsByGoal = new Map(totals.map(item => [item.idGoal, item]));

        const progress: SavingsGoalProgress[] = goals.map(goal => {
            const item = totalsByGoal.get(goal.id!);

            return new SavingsGoalProgress(goal, 
                item?.saved ?? 0, 
                item?.contributionCount ?? 0);
        });

        let totalTarget = 0;
        let totalSaved = 0;
        let activeCount = 0;
        let completedCount = 0;
        for (const item of progress) {
            totalTarget += item.goal.targetAmount;
            totalSaved += item.saved;
            if (item.status === "completed") completedCount++;
            else activeCount++;
        }

        return {
            list: progress.map(item => item.toDto()), 
            summary: {
                count: goals.length, 
                activeCount, 
                completedCount, 
                totalTarget: Money.fromCents(totalTarget), 
                totalSaved: Money.fromCents(totalSaved), 
                totalRemaining: Money.fromCents(Math.max(totalTarget - totalSaved, 0))
            }
        };
    }

    async addContribution(contribution: SavingsContribution): Promise<void> {
        // se comprueba la pertenencia de la meta antes de escribir el aporte
        await this.repository.get(contribution.idUser!, contribution.idGoal);

        await this.repository.addContribution(contribution);
    }
    async getContributions(idUser: string, idGoal: string): Promise<SavingsContribution[]> {
        await this.repository.get(idUser, idGoal);

        return this.repository.getContributions(idUser, idGoal);
    }
    async deleteContribution(idUser: string, idGoal: string, id: string): Promise<void> {
        await this.repository.get(idUser, idGoal);

        await this.repository.deleteContribution(idUser, idGoal, id);
    }
}
