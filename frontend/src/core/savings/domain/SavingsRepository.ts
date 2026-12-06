import { SavingsGoal } from "./SavingsGoal";
import type { SavingsList } from "./SavingsGoal";
import { SavingsContribution } from "./SavingsContribution";

export interface SavingsRepository {
    add(goal: SavingsGoal): Promise<void>;
    update(goal: SavingsGoal): Promise<void>;
    delete(id: string): Promise<void>;

    get(id: string): Promise<SavingsGoal>;
    getList(): Promise<SavingsList>;

    getContributions(idGoal: string): Promise<SavingsContribution[]>;
    addContribution(contribution: SavingsContribution): Promise<void>;
    deleteContribution(idGoal: string, id: string): Promise<void>;
}
