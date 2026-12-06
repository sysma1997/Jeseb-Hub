import { PrismaClient } from "../../../generated/prisma/client";
import { v4 as Uuid } from "uuid";

import { Subscription } from "../domain/Subscription";
import type { SubscriptionFrequency } from "../domain/Subscription";
import { SubscriptionRepository } from "../domain/SubscriptionRepository";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { Money } from "../../shared/domain/Money";

export class SubscriptionPrismaRepository implements SubscriptionRepository {
    private readonly prisma: PrismaClient;
    private readonly translator: TranslatorRepository;

    constructor(prisma: PrismaClient, translator: TranslatorRepository) {
        this.prisma = prisma;
        this.translator = translator;
    }

    private parse(row: any): Subscription {
        return Subscription.FromDto(this.translator, {
            ...row, 
            frequency: row.frequency as SubscriptionFrequency, 
            reminderDaysBefore: row.reminderDaysBefore ?? undefined, 
            notes: row.notes ?? undefined, 
            createdAt: row.createdAt ?? undefined, 
            updatedAt: row.updatedAt ?? undefined
        });
    }

    async add(subscription: Subscription): Promise<void> {
        await this.prisma.subscription.create({
            data: {
                id: subscription.id ?? Uuid(), 
                idUser: subscription.idUser!, 
                name: subscription.name, 
                amount: Money.toDecimalString(subscription.amount), 
                frequency: subscription.frequency, 
                category: subscription.category, 
                nextChargeDate: subscription.nextChargeDate, 
                active: subscription.active, 
                reminderDaysBefore: subscription.reminderDaysBefore ?? null, 
                notes: subscription.notes ?? null
            }
        });
    }

    async update(subscription: Subscription): Promise<void> {
        const result = await this.prisma.subscription.updateMany({
            where: { idUser: subscription.idUser!, id: subscription.id! }, 
            data: {
                name: subscription.name, 
                amount: Money.toDecimalString(subscription.amount), 
                frequency: subscription.frequency, 
                category: subscription.category, 
                nextChargeDate: subscription.nextChargeDate, 
                active: subscription.active, 
                reminderDaysBefore: subscription.reminderDaysBefore ?? null, 
                notes: subscription.notes ?? null
            }
        });
        if (result.count === 0)
            throw new Error(this.translator.translate("subscriptions.errors.notFound"));
    }

    async delete(idUser: string, id: string): Promise<void> {
        const result = await this.prisma.subscription.deleteMany({
            where: { idUser, id }
        });
        if (result.count === 0)
            throw new Error(this.translator.translate("subscriptions.errors.notFound"));
    }

    async get(idUser: string, id: string): Promise<Subscription> {
        const subscription = await this.prisma.subscription.findFirst({
            where: { idUser, id }
        });
        if (!subscription) 
            throw new Error(this.translator.translate("subscriptions.errors.notFound"));

        return this.parse(subscription);
    }

    async getList(idUser: string): Promise<Subscription[]> {
        const subscriptions = await this.prisma.subscription.findMany({
            where: { idUser }, 
            orderBy: [{ active: "desc" }, { nextChargeDate: "asc" }]
        });

        return subscriptions.map(subscription => this.parse(subscription));
    }

    async getDueReminderCandidates(from: Date, until: Date): Promise<Subscription[]> {
        const subscriptions = await this.prisma.subscription.findMany({
            where: {
                active: true, 
                reminderDaysBefore: { not: null }, 
                nextChargeDate: { gte: from, lte: until }
            }, 
            orderBy: { nextChargeDate: "asc" }
        });

        return subscriptions.map(subscription => this.parse(subscription));
    }
}
