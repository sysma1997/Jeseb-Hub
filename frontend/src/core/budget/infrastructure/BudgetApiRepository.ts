import { Budget } from "../domain/Budget";
import type { BudgetDto, BudgetList } from "../domain/Budget";
import type { BudgetRepository, CopyResult } from "../domain/BudgetRepository";
import { Api, ApiMethods } from "../../shared/infrastructure/Api";
import type { ApiResponse } from "../../shared/infrastructure/Api";

export class BudgetApiRepository extends Api implements BudgetRepository {
    async add(budget: Budget): Promise<void> {
        const response: ApiResponse = await this.fetch(ApiMethods.POST, "budget/add", budget.toDto());
        if (response.status >= 400)
            throw new Error(response.data);
    }
    async update(budget: Budget): Promise<void> {
        const response: ApiResponse = await this.fetch(ApiMethods.PUT, "budget/update", budget.toDto());
        if (response.status >= 400)
            throw new Error(response.data);
    }
    async delete(id: string): Promise<void> {
        const response: ApiResponse = await this.fetch(ApiMethods.DELETE, `budget/delete/${id}`);
        if (response.status >= 400)
            throw new Error(response.data);
    }
    async get(id: string): Promise<Budget> {
        const response: ApiResponse = await this.fetch(ApiMethods.GET, `budget/get/${id}`);
        if (response.status >= 400)
            throw new Error(response.data);

        return Budget.FromDto(JSON.parse(response.data) as BudgetDto);
    }

    async getList(period: string): Promise<BudgetList> {
        const response: ApiResponse = await this.fetch(ApiMethods.GET, `budget/list/${period}`);
        if (response.status >= 400)
            throw new Error(response.data);

        return JSON.parse(response.data) as BudgetList;
    }
    async copy(fromPeriod: string, toPeriod: string): Promise<CopyResult> {
        const response: ApiResponse = await this.fetch(ApiMethods.POST, "budget/copy", {
            fromPeriod, toPeriod
        });
        if (response.status >= 400)
            throw new Error(response.data);

        return JSON.parse(response.data) as CopyResult;
    }
}
