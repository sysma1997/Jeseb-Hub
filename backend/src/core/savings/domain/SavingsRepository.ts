import { SavingsGoal } from "./SavingsGoal";
import { SavingsContribution } from "./SavingsContribution";
import type { SavingsTotal } from "./SavingsProgress";

export interface SavingsRepository {
    add(goal: SavingsGoal): Promise<void>;
    update(goal: SavingsGoal): Promise<void>;
    delete(idUser: string, id: string): Promise<void>;

    get(idUser: string, id: string): Promise<SavingsGoal>;
    getList(idUser: string): Promise<SavingsGoal[]>;

    // total abonado por meta, usado para calcular progreso y resumen
    getTotals(idUser: string): Promise<SavingsTotal[]>;

    addContribution(contribution: SavingsContribution): Promise<void>;
    deleteContribution(idUser: string, idGoal: string, id: string): Promise<void>;
    getContributions(idUser: string, idGoal: string): Promise<SavingsContribution[]>;
}
