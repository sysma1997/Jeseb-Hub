import { Budget } from "./Budget";
import type { CategorySpending } from "./BudgetProgress";

export interface BudgetRepository {
    add(budget: Budget): Promise<void>;
    addMany(budgets: Budget[]): Promise<number>;
    update(budget: Budget): Promise<void>;
    delete(idUser: string, id: string): Promise<void>;

    get(idUser: string, id: string): Promise<Budget>;
    getByCategory(idUser: string, category: string, period: string): Promise<Budget | undefined>;
    getList(idUser: string, period: string): Promise<Budget[]>;

    // gasto agregado por categoria para el periodo, usado para calcular progreso
    getSpending(idUser: string, period: string): Promise<CategorySpending[]>;

    // periodos con presupuesto de todos los usuarios; lo usa el barrido de
    // notificaciones para reevaluar avisos aunque no haya actividad nueva
    getActivePeriods(): Promise<Array<{ idUser: string; period: string }>>;
}
