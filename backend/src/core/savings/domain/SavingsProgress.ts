import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import { SavingsGoal } from "./SavingsGoal";
import { Money } from "../../shared/domain/Money";

dayjs.extend(dayjsUtc);

export type SavingsStatus = "active" | "completed";

// total abonado a una meta; siempre en centavos enteros
export interface SavingsTotal {
    idGoal: string;
    saved: number;
    contributionCount: number;
}

export class SavingsGoalProgress {
    constructor(public readonly goal: SavingsGoal, 
        public readonly saved: number, 
        public readonly contributionCount: number) {}

    get remaining(): number {
        // "faltante" nunca es negativo: si se abono de mas, la meta sigue cumplida
        return Math.max(this.goal.targetAmount - this.saved, 0);
    }
    get percent(): number {
        if (this.goal.targetAmount <= 0) return 0;

        return Math.round((this.saved * 100) / this.goal.targetAmount);
    }
    get status(): SavingsStatus {
        return this.saved >= this.goal.targetAmount ? "completed" : "active";
    }

    toDto(): SavingsGoalProgressDto {
        return {
            id: this.goal.id!, 
            name: this.goal.name, 
            targetAmount: Money.fromCents(this.goal.targetAmount), 
            saved: Money.fromCents(this.saved), 
            remaining: Money.fromCents(this.remaining), 
            percent: this.percent, 
            status: this.status, 
            contributionCount: this.contributionCount, 
            targetDate: this.goal.targetDate ? 
                dayjs.utc(this.goal.targetDate).format("YYYY-MM-DDTHH:mm:ss[Z]") : 
                undefined
        };
    }
}

export interface SavingsGoalProgressDto {
    id: string;
    name: string;
    targetAmount: number;
    saved: number;
    remaining: number;
    percent: number;
    status: SavingsStatus;
    contributionCount: number;
    targetDate?: string;
}

export interface SavingsSummaryDto {
    count: number;
    activeCount: number;
    completedCount: number;
    totalTarget: number;
    totalSaved: number;
    totalRemaining: number;
}
