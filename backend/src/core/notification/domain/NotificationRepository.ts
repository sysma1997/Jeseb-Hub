import { Notification } from "./Notification";
import { Pagination } from "../../shared/domain/Pagination";

export interface NotificationRepository {
    // crea las notificaciones nuevas y omite las que ya existen por dedupeKey
    addMany(notifications: Notification[]): Promise<number>;

    getList(idUser: string, limit?: number, page?: number): Promise<Pagination<Notification>>;
    getUnreadCount(idUser: string): Promise<number>;
    markRead(idUser: string, ids: string[], at: Date): Promise<number>;
    markAllRead(idUser: string, at: Date): Promise<number>;

    // correos pendientes de todos los usuarios; el servicio comprueba las
    // preferencias y el estado actual de la deuda antes de enviar
    getPendingEmails(limit: number): Promise<Notification[]>;
    markEmailSent(idUser: string, id: string, at: Date): Promise<void>;
    markEmailSkipped(idUser: string, id: string, at: Date): Promise<void>;
    markEmailFailed(idUser: string, id: string, at: Date): Promise<void>;
}
