import { PrismaClient, Prisma } from "../../../generated/prisma/client";
import { v4 as Uuid } from "uuid";

import { Notification } from "../domain/Notification";
import { NotificationRepository } from "../domain/NotificationRepository";
import { Pagination } from "../../shared/domain/Pagination";

export class NotificationPrismaRepository implements NotificationRepository {
    private readonly prisma: PrismaClient;

    constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    private parse(row: any): Notification {
        return Notification.FromRow({
            ...row, 
            data: row.data as Record<string, any>
        });
    }

    async addMany(notifications: Notification[]): Promise<number> {
        if (notifications.length === 0) return 0;
        // un aviso siempre pertenece a un usuario; fallar aqui da un mensaje
        // claro en vez del error de Prisma por idUser undefined
        if (notifications.some(notification => !notification.idUser))
            throw new Error("Notification idUser is required.");

        const result = await this.prisma.notification.createMany({
            data: notifications.map(notification => ({
                id: notification.id ?? Uuid(), 
                idUser: notification.idUser!, 
                kind: notification.kind, 
                dedupeKey: notification.dedupeKey, 
                data: notification.data as Prisma.InputJsonValue, 
                inApp: notification.inApp, 
                emailStatus: notification.emailStatus, 
                emailSentAt: notification.emailSentAt ?? null, 
                emailAttempts: notification.emailAttempts, 
                emailLastAttemptAt: notification.emailLastAttemptAt ?? null, 
                ...(notification.createdAt ? { createdAt: notification.createdAt } : {})
            })), 
            // el indice unico (idUser, dedupeKey) evita duplicados si el barrido
            // se ejecuta dos veces o coinciden dos instancias del backend
            skipDuplicates: true
        });

        return result.count;
    }

    async getList(idUser: string, limit?: number, page?: number): Promise<Pagination<Notification>> {
        const take = limit ?? 20;
        const skip = page ?? 1;
        const where = { idUser, inApp: true };

        const [notifications, total] = await Promise.all([
            this.prisma.notification.findMany({
                where, 
                orderBy: { createdAt: "desc" }, 
                take: take, 
                skip: (skip - 1) * take
            }), 
            this.prisma.notification.count({ where })
        ]);

        const pagination = new Pagination<Notification>();
        pagination.list = notifications.map(notification => this.parse(notification));
        pagination.pages = Pagination.PageLength(total, take);

        return pagination;
    }

    async getUnreadCount(idUser: string): Promise<number> {
        return this.prisma.notification.count({
            where: { idUser, inApp: true, readAt: null }
        });
    }

    async markRead(idUser: string, ids: string[], at: Date): Promise<number> {
        if (ids.length === 0) return 0;

        const result = await this.prisma.notification.updateMany({
            where: { idUser, id: { in: ids } }, 
            data: { readAt: at }
        });

        return result.count;
    }

    async markAllRead(idUser: string, at: Date): Promise<number> {
        const result = await this.prisma.notification.updateMany({
            where: { idUser, readAt: null }, 
            data: { readAt: at }
        });

        return result.count;
    }

    async getPendingEmails(limit: number): Promise<Notification[]> {
        const notifications = await this.prisma.notification.findMany({
            where: {
                emailStatus: { in: ["pending", "failed"] }, 
                emailAttempts: { lt: Notification.MaxEmailAttempts }
            }, 
            orderBy: { createdAt: "asc" }, 
            take: limit
        });

        return notifications.map(notification => this.parse(notification));
    }

    async markEmailSent(idUser: string, id: string, at: Date): Promise<void> {
        await this.prisma.notification.updateMany({
            where: { idUser, id }, 
            data: {
                emailStatus: "sent", 
                emailSentAt: at, 
                emailLastAttemptAt: at
            }
        });
    }

    async markEmailSkipped(idUser: string, id: string, at: Date): Promise<void> {
        await this.prisma.notification.updateMany({
            where: { idUser, id }, 
            data: {
                emailStatus: "skipped", 
                emailLastAttemptAt: at
            }
        });
    }

    async markEmailFailed(idUser: string, id: string, at: Date): Promise<void> {
        await this.prisma.notification.updateMany({
            where: { idUser, id }, 
            data: {
                emailStatus: "failed", 
                emailAttempts: { increment: 1 }, 
                emailLastAttemptAt: at
            }
        });
    }
}
