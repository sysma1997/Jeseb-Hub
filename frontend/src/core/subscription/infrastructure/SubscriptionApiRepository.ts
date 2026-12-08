import { Subscription } from "../domain/Subscription";
import type { SubscriptionDto, SubscriptionList } from "../domain/Subscription";
import type { SubscriptionRepository } from "../domain/SubscriptionRepository";
import { Api, ApiMethods } from "../../shared/infrastructure/Api";
import type { ApiResponse } from "../../shared/infrastructure/Api";

export class SubscriptionApiRepository extends Api implements SubscriptionRepository {
    async add(subscription: Subscription): Promise<void> {
        const response: ApiResponse = await this.fetch(
            ApiMethods.POST, "subscription/add", subscription.toDto());
        if (response.status >= 400)
            throw new Error(response.data);
    }

    async update(subscription: Subscription): Promise<void> {
        const response: ApiResponse = await this.fetch(
            ApiMethods.PUT, "subscription/update", subscription.toDto());
        if (response.status >= 400)
            throw new Error(response.data);
    }

    async markPaid(id: string): Promise<void> {
        const response: ApiResponse = await this.fetch(
            ApiMethods.POST, `subscription/pay/${encodeURIComponent(id)}`);
        if (response.status >= 400)
            throw new Error(response.data);
    }

    async delete(id: string): Promise<void> {
        const response: ApiResponse = await this.fetch(
            ApiMethods.DELETE, `subscription/delete/${id}`);
        if (response.status >= 400)
            throw new Error(response.data);
    }

    async get(id: string): Promise<Subscription> {
        const response: ApiResponse = await this.fetch(
            ApiMethods.GET, `subscription/get/${id}`);
        if (response.status >= 400)
            throw new Error(response.data);

        return Subscription.FromDto(
            JSON.parse(response.data) as SubscriptionDto);
    }

    async getList(): Promise<SubscriptionList> {
        const response: ApiResponse = await this.fetch(
            ApiMethods.GET, "subscription/list");
        if (response.status >= 400)
            throw new Error(response.data);

        return JSON.parse(response.data) as SubscriptionList;
    }
}
