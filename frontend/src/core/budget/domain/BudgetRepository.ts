import { Budget } from "./Budget";
import type { BudgetList } from "./Budget";

export interface CopyResult {
    count: number;
    message?: string;
}

export interface BudgetRepository {
    add(budget: Budget): Promise<void>;
    update(budget: Budget): Promise<void>;
    delete(id: string): Promise<void>;
    get(id: string): Promise<Budget>;

    getList(period: string): Promise<BudgetList>;
    copy(fromPeriod: string, toPeriod: string): Promise<CopyResult>;
}
