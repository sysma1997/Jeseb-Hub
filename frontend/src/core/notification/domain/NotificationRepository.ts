import type { NotificationListDto, NotificationPreferencesDto, NotificationPreferencesInput } from "./Notification";

export interface NotificationRepository {
    getList(limit?: number, page?: number): Promise<NotificationListDto>;
    getUnreadCount(): Promise<number>;
    markRead(ids: string[]): Promise<string>;
    markAllRead(): Promise<string>;

    getPreferences(): Promise<NotificationPreferencesDto>;
    updatePreferences(preferences: NotificationPreferencesInput): Promise<NotificationPreferencesDto & { message?: string }>;
}
