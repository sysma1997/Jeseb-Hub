import type {
    NotificationListDto,
    NotificationPreferencesDto,
    NotificationPreferencesInput
} from "../domain/Notification";
import type { NotificationRepository } from "../domain/NotificationRepository";
import { Api, ApiMethods } from "../../shared/infrastructure/Api";
import type { ApiResponse } from "../../shared/infrastructure/Api";

export class NotificationApiRepository extends Api implements NotificationRepository {
    async getList(limit: number = 20, page: number = 1): Promise<NotificationListDto> {
        const response: ApiResponse = await this.fetch(
            ApiMethods.GET, `notification/list?limit=${limit}&page=${page}`);
        if (response.status >= 400)
            throw new Error(response.data);

        return JSON.parse(response.data) as NotificationListDto;
    }
    async getUnreadCount(): Promise<number> {
        const response: ApiResponse = await this.fetch(ApiMethods.GET, "notification/unread");
        if (response.status >= 400)
            throw new Error(response.data);

        const data: { count: number } = JSON.parse(response.data);
        return data.count;
    }
    async markRead(ids: string[]): Promise<string> {
        const response: ApiResponse = await this.fetch(ApiMethods.POST, "notification/read", { ids });
        if (response.status >= 400)
            throw new Error(response.data);

        return response.data;
    }
    async markAllRead(): Promise<string> {
        const response: ApiResponse = await this.fetch(ApiMethods.POST, "notification/read-all");
        if (response.status >= 400)
            throw new Error(response.data);

        return response.data;
    }

    async getPreferences(): Promise<NotificationPreferencesDto> {
        const response: ApiResponse = await this.fetch(ApiMethods.GET, "notification/preferences");
        if (response.status >= 400)
            throw new Error(response.data);

        return JSON.parse(response.data) as NotificationPreferencesDto;
    }
    async updatePreferences(preferences: NotificationPreferencesInput): Promise<NotificationPreferencesDto & { message?: string }> {
        const response: ApiResponse = await this.fetch(
            ApiMethods.PUT, "notification/preferences", preferences);
        if (response.status >= 400)
            throw new Error(response.data);

        return JSON.parse(response.data) as NotificationPreferencesDto & { message?: string };
    }
}
