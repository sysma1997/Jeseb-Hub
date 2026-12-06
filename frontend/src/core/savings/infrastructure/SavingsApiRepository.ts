import { SavingsGoal } from "../domain/SavingsGoal";
import type { SavingsGoalDto, SavingsList } from "../domain/SavingsGoal";
import { SavingsContribution } from "../domain/SavingsContribution";
import type { SavingsContributionDto } from "../domain/SavingsContribution";
import type { SavingsRepository } from "../domain/SavingsRepository";
import { Api, ApiMethods } from "../../shared/infrastructure/Api";
import type { ApiResponse } from "../../shared/infrastructure/Api";

export class SavingsApiRepository extends Api implements SavingsRepository {
    async add(goal: SavingsGoal): Promise<void> {
        const response: ApiResponse = await this.fetch(ApiMethods.POST, "savings/add", goal.toDto());
        if (response.status >= 400)
            throw new Error(response.data);
    }
    async update(goal: SavingsGoal): Promise<void> {
        const response: ApiResponse = await this.fetch(ApiMethods.PUT, "savings/update", goal.toDto());
        if (response.status >= 400)
            throw new Error(response.data);
    }
    async delete(id: string): Promise<void> {
        const response: ApiResponse = await this.fetch(ApiMethods.DELETE, `savings/delete/${id}`);
        if (response.status >= 400)
            throw new Error(response.data);
    }
    async get(id: string): Promise<SavingsGoal> {
        const response: ApiResponse = await this.fetch(ApiMethods.GET, `savings/get/${id}`);
        if (response.status >= 400)
            throw new Error(response.data);

        return SavingsGoal.FromDto(JSON.parse(response.data) as SavingsGoalDto);
    }

    async getList(): Promise<SavingsList> {
        const response: ApiResponse = await this.fetch(ApiMethods.GET, "savings/list");
        if (response.status >= 400)
            throw new Error(response.data);

        return JSON.parse(response.data) as SavingsList;
    }

    async getContributions(idGoal: string): Promise<SavingsContribution[]> {
        const response: ApiResponse = await this.fetch(
            ApiMethods.GET, `savings/contribution/list/${idGoal}`);
        if (response.status >= 400)
            throw new Error(response.data);

        const list = JSON.parse(response.data) as SavingsContributionDto[];
        return list.map(item => SavingsContribution.FromDto(item));
    }
    async addContribution(contribution: SavingsContribution): Promise<void> {
        const response: ApiResponse = await this.fetch(
            ApiMethods.POST, "savings/contribution/add", contribution.toDto());
        if (response.status >= 400)
            throw new Error(response.data);
    }
    async deleteContribution(idGoal: string, id: string): Promise<void> {
        const response: ApiResponse = await this.fetch(
            ApiMethods.DELETE, `savings/contribution/delete/${idGoal}/${id}`);
        if (response.status >= 400)
            throw new Error(response.data);
    }
}
