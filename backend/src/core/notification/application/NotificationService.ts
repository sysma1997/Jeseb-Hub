import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import { Notification } from "../domain/Notification";
import type { BudgetAlertData, DebtDueSoonData, SubscriptionDueSoonData } 
    from "../domain/Notification";
import { NotificationRepository } from "../domain/NotificationRepository";
import { DebtRepository } from "../../debt/domain/DebtRepository";
import { Debt } from "../../debt/domain/Debt";
import { Budget } from "../../budget/domain/Budget";
import { BudgetProgress } from "../../budget/domain/BudgetProgress";
import { BudgetRepository } from "../../budget/domain/BudgetRepository";
import { Subscription } from "../../subscription/domain/Subscription";
import { SubscriptionRepository } from "../../subscription/domain/SubscriptionRepository";
import { User } from "../../user/domain/User";
import type { NotificationPreferencesInput } from "../../user/domain/User";
import { getNotificationConfig } from "../../user/domain/User";
import { UserRepository } from "../../user/domain/UserRepository";
import { EmailSender } from "../../shared/domain/EmailSender";
import { EmailTemplates } from "../../shared/domain/EmailTemplate";
import { Money } from "../../shared/domain/Money";
import { Pagination } from "../../shared/domain/Pagination";
import { TranslatorI18nRepository } from "../../shared/infrastructure/i18next";

dayjs.extend(dayjsUtc);

export interface NotificationPreferencesDto {
    inApp: boolean;
    email: boolean;
    defaultDaysBefore: number;
    locale: "en" | "es";
    timeZone: string;
    emailAvailable: boolean;
}

export class NotificationService {
    private readonly notifications: NotificationRepository;
    private readonly debts: DebtRepository;
    private readonly budgets: BudgetRepository;
    private readonly subscriptions: SubscriptionRepository;
    private readonly users: UserRepository;
    private readonly emailSender: EmailSender;

    constructor(notifications: NotificationRepository, 
        debts: DebtRepository, 
        budgets: BudgetRepository, 
        subscriptions: SubscriptionRepository, 
        users: UserRepository, 
        emailSender: EmailSender) {
        this.notifications = notifications;
        this.debts = debts;
        this.budgets = budgets;
        this.subscriptions = subscriptions;
        this.users = users;
        this.emailSender = emailSender;
    }

    private static startOfUtcDay(date: Date): Date {
        return dayjs.utc(date).startOf("day").toDate();
    }
    private static daysUntil(dueDate: Date, now: Date): number {
        return dayjs.utc(dueDate).startOf("day")
            .diff(dayjs.utc(now).startOf("day"), "day");
    }
    private static isSendHour(timeZone: string | undefined, now: Date): boolean {
        try {
            const parts = new Intl.DateTimeFormat("en-US", {
                timeZone: timeZone || "UTC", 
                hour: "numeric", 
                hour12: false
            }).formatToParts(now);
            const value = parts.find(part => part.type === "hour")?.value ?? "0";
            const hour = Number(value) % 24;

            return hour >= 8 && hour < 20;
        } catch {
            // una zona invalida no debe bloquear el envio para siempre
            return true;
        }
    }

    async createDueSoon(now: Date = new Date()): Promise<number> {
        const from: Date = NotificationService.startOfUtcDay(now);
        // 365 es el maximo permitido por el formulario de deudas
        const until: Date = dayjs.utc(from).add(365, "day").toDate();
        const candidates: Debt[] = await this.debts.getDueReminderCandidates(from, until);
        const users: Map<string, User | undefined> = new Map();
        const pending: Notification[] = [];

        for (const debt of candidates) {
            if (!debt.id || !debt.idUser || !debt.dueDate || 
                debt.reminderDaysBefore === undefined) continue;
            if (debt.pendingAmount <= 0) continue;

            const days: number = NotificationService.daysUntil(debt.dueDate, now);
            if (days < 0 || days > debt.reminderDaysBefore) continue;

            // se cachea el usuario: varias deudas del mismo usuario no repiten
            // la consulta dentro del mismo barrido
            let user = users.get(debt.idUser);
            if (!users.has(debt.idUser)) {
                try {
                    user = await this.users.get(debt.idUser);
                } catch {
                    user = undefined;
                }
                users.set(debt.idUser, user);
            }
            if (!user) continue;

            const channels = getNotificationConfig(user.config).channels;
            const emailAvailable: boolean = channels.email && this.emailSender.enabled;

            // si no hay ningun canal disponible no se crea una fila vacia
            if (!channels.inApp && !emailAvailable) continue;

            const dueDateKey: string = dayjs.utc(debt.dueDate).format("YYYY-MM-DD");
            const dedupeKey: string = `debt:${debt.id}:${dueDateKey}:dueSoon`;
            const data: DebtDueSoonData = {
                debtId: debt.id, 
                person: debt.person, 
                type: debt.type, 
                amount: Money.fromCents(debt.pendingAmount), 
                dueDate: dayjs.utc(debt.dueDate).format("YYYY-MM-DDTHH:mm:ss[Z]"), 
                daysBefore: debt.reminderDaysBefore
            };

            pending.push(new Notification("debt.dueSoon", dedupeKey, data, 
                channels.inApp, 
                emailAvailable ? "pending" : 
                    (channels.email ? "skipped" : "none"), 
                undefined, debt.idUser));
        }

        return this.notifications.addMany(pending);
    }

    async createSubscriptionDueSoon(now: Date = new Date()): Promise<number> {
        const from: Date = NotificationService.startOfUtcDay(now);
        // 365 es el maximo permitido por el formulario de suscripciones
        const until: Date = dayjs.utc(from).add(365, "day").toDate();
        const candidates: Subscription[] = 
            await this.subscriptions.getDueReminderCandidates(from, until);
        const users: Map<string, User | undefined> = new Map();
        const pending: Notification[] = [];

        for (const subscription of candidates) {
            if (!subscription.id || !subscription.idUser || 
                subscription.reminderDaysBefore === undefined) continue;

            const days: number = NotificationService.daysUntil(
                subscription.nextChargeDate, now);
            if (days < 0 || days > subscription.reminderDaysBefore) continue;

            let user = users.get(subscription.idUser);
            if (!users.has(subscription.idUser)) {
                try {
                    user = await this.users.get(subscription.idUser);
                } catch {
                    user = undefined;
                }
                users.set(subscription.idUser, user);
            }
            if (!user) continue;

            const channels = getNotificationConfig(user.config).channels;
            const emailAvailable: boolean = channels.email && this.emailSender.enabled;
            if (!channels.inApp && !emailAvailable) continue;

            const chargeDateKey: string = dayjs.utc(
                subscription.nextChargeDate).format("YYYY-MM-DD");
            const dedupeKey: string = 
                `subscription:${subscription.id}:${chargeDateKey}:dueSoon`;
            const data: SubscriptionDueSoonData = {
                subscriptionId: subscription.id, 
                name: subscription.name, 
                amount: Money.fromCents(subscription.amount), 
                frequency: subscription.frequency, 
                category: subscription.category, 
                nextChargeDate: dayjs.utc(subscription.nextChargeDate)
                    .format("YYYY-MM-DDTHH:mm:ss[Z]"), 
                daysBefore: subscription.reminderDaysBefore
            };

            pending.push(new Notification("subscription.dueSoon", dedupeKey, data, 
                channels.inApp, 
                emailAvailable ? "pending" : 
                    (channels.email ? "skipped" : "none"), 
                undefined, subscription.idUser));
        }

        return this.notifications.addMany(pending);
    }

    // Evalua los presupuestos de los periodos indicados y crea un aviso por
    // presupuesto y nivel. El indice unico de dedupeKey evita repetirlo.
    async createBudgetAlerts(idUser: string, periods: string[]): Promise<number> {
        const unique: string[] = Array.from(new Set(
            periods.filter(period => Budget.IsValidPeriod(period))));
        if (unique.length === 0) return 0;

        let user: User | undefined;
        try {
            user = await this.users.get(idUser);
        } catch {
            return 0;
        }
        if (!user) return 0;

        const channels = getNotificationConfig(user.config).channels;
        const emailAvailable: boolean = channels.email && this.emailSender.enabled;

        // sin ningun canal habilitado no hace falta calcular el gasto
        if (!channels.inApp && !emailAvailable) return 0;

        const pending: Notification[] = [];
        for (const period of unique) {
            const [budgets, spending] = await Promise.all([
                this.budgets.getList(idUser, period), 
                this.budgets.getSpending(idUser, period)
            ]);
            const spendingByCategory = new Map(spending.map(item => [item.category, item]));

            for (const budget of budgets) {
                if (!budget.id) continue;

                const item = spendingByCategory.get(budget.category);
                const progress = new BudgetProgress(budget, 
                    item?.spent ?? 0, 
                    item?.transactionCount ?? 0);

                if (progress.status !== "near" && progress.status !== "exceeded") continue;

                const data: BudgetAlertData = {
                    budgetId: budget.id, 
                    category: budget.category, 
                    period: budget.period, 
                    amount: Money.fromCents(budget.amount), 
                    spent: Money.fromCents(progress.spent), 
                    percent: progress.percent, 
                    alertPercent: budget.alertPercent, 
                    status: progress.status
                };
                const kind = (progress.status === "exceeded") ? 
                    "budget.exceeded" : "budget.nearLimit";

                pending.push(new Notification(kind, 
                    `budget:${budget.id}:${period}:${progress.status}`, 
                    data, 
                    channels.inApp, 
                    emailAvailable ? "pending" : 
                        (channels.email ? "skipped" : "none"), 
                    undefined, idUser));
            }
        }

        if (pending.length === 0) return 0;

        return this.notifications.addMany(pending);
    }

    async createBudgetAlertsForAll(now: Date = new Date()): Promise<number> {
        const periods = await this.budgets.getActivePeriods();
        const current: string = Budget.CurrentPeriod(now);
        const byUser = new Map<string, string[]>();

        // el barrido de respaldo solo revisa el mes en curso: los meses
        // pasados ya no cambian y no deben llenar la campana de avisos viejos
        for (const item of periods) {
            if (item.period !== current) continue;

            const list = byUser.get(item.idUser) ?? [];
            if (!list.includes(item.period)) list.push(item.period);
            byUser.set(item.idUser, list);
        }

        let created = 0;
        for (const [idUser, userPeriods] of byUser) {
            try {
                created += await this.createBudgetAlerts(idUser, userPeriods);
            } catch (err: any) {
                console.warn(`Could not process budget alerts: ${err?.message ?? "unknown error"}.`);
            }
        }

        return created;
    }

    private async skipEmail(notification: Notification, now: Date): Promise<void> {
        await this.notifications.markEmailSkipped(
            notification.idUser!, notification.id!, now);
    }
    private async sendEmail(notification: Notification, 
        user: User, subject: string, html: string, now: Date): Promise<void> {
        try {
            await this.emailSender.send(user.email, subject, html);
            await this.notifications.markEmailSent(
                notification.idUser!, notification.id!, now);
        } catch {
            await this.notifications.markEmailFailed(
                notification.idUser!, notification.id!, now);
        }
    }

    private async dispatchDebtEmail(notification: Notification, 
        user: User, translator: TranslatorI18nRepository, now: Date): Promise<void> {
        const data = notification.data as unknown as DebtDueSoonData;
        if (!data?.debtId) {
            await this.skipEmail(notification, now);
            return;
        }

        // se relee la deuda para no enviar avisos de deudas ya pagadas,
        // eliminadas o cuya fecha de vencimiento cambio
        let debt: Debt;
        try {
            debt = await this.debts.get(notification.idUser!, data.debtId);
        } catch {
            await this.skipEmail(notification, now);
            return;
        }
        if (debt.pendingAmount <= 0 || !debt.dueDate) {
            await this.skipEmail(notification, now);
            return;
        }

        const currentDue: string = dayjs.utc(debt.dueDate).format("YYYY-MM-DD");
        const expectedDue: string = dayjs.utc(data.dueDate).format("YYYY-MM-DD");
        if (currentDue !== expectedDue) {
            await this.skipEmail(notification, now);
            return;
        }

        const days: number = NotificationService.daysUntil(debt.dueDate, now);
        const html: string = EmailTemplates.DebtDueSoonEmail(translator, user.name, {
            person: debt.person, 
            type: debt.type, 
            amount: Money.toDecimalString(debt.pendingAmount), 
            dueDate: debt.dueDate, 
            days: days
        });
        const subject: string = `Jeseb Hub - ${translator.translate("notifications.email.subject")}`;

        await this.sendEmail(notification, user, subject, html, now);
    }

    private async dispatchBudgetEmail(notification: Notification, 
        user: User, translator: TranslatorI18nRepository, now: Date): Promise<void> {
        const data = notification.data as unknown as BudgetAlertData;
        if (!data?.budgetId) {
            await this.skipEmail(notification, now);
            return;
        }

        // se relee el presupuesto y su gasto: si ya no esta en el nivel que
        // genero el aviso, el correo deja de ser valido
        let budget: Budget;
        try {
            budget = await this.budgets.get(notification.idUser!, data.budgetId);
        } catch {
            await this.skipEmail(notification, now);
            return;
        }
        if (budget.period !== data.period) {
            await this.skipEmail(notification, now);
            return;
        }

        const spending = await this.budgets.getSpending(notification.idUser!, budget.period);
        const item = spending.find(entry => entry.category === budget.category);
        const progress = new BudgetProgress(budget, 
            item?.spent ?? 0, 
            item?.transactionCount ?? 0);
        const expected = (notification.kind === "budget.exceeded") ? "exceeded" : "near";
        if (progress.status !== expected) {
            await this.skipEmail(notification, now);
            return;
        }

        const html: string = EmailTemplates.BudgetAlertEmail(translator, user.name, {
            category: budget.category, 
            period: budget.period, 
            amount: Money.toDecimalString(budget.amount), 
            spent: Money.toDecimalString(progress.spent), 
            percent: progress.percent, 
            status: expected
        });
        const subjectKey = (expected === "exceeded") ? 
            "notifications.email.budgetExceededSubject" : 
            "notifications.email.budgetNearSubject";
        const subject: string = `Jeseb Hub - ${translator.translate(subjectKey)}`;

        await this.sendEmail(notification, user, subject, html, now);
    }

    private async dispatchSubscriptionEmail(notification: Notification, 
        user: User, translator: TranslatorI18nRepository, now: Date): Promise<void> {
        const data = notification.data as unknown as SubscriptionDueSoonData;
        if (!data?.subscriptionId) {
            await this.skipEmail(notification, now);
            return;
        }

        // se relee la suscripcion para no enviar avisos de cobros pausados,
        // eliminados o cuya fecha de cobro ya cambio
        let subscription: Subscription;
        try {
            subscription = await this.subscriptions.get(
                notification.idUser!, data.subscriptionId);
        } catch {
            await this.skipEmail(notification, now);
            return;
        }
        if (!subscription.active || 
            subscription.reminderDaysBefore === undefined) {
            await this.skipEmail(notification, now);
            return;
        }

        const currentDate: string = dayjs.utc(
            subscription.nextChargeDate).format("YYYY-MM-DD");
        const expectedDate: string = dayjs.utc(
            data.nextChargeDate).format("YYYY-MM-DD");
        if (currentDate !== expectedDate) {
            await this.skipEmail(notification, now);
            return;
        }

        const days: number = NotificationService.daysUntil(
            subscription.nextChargeDate, now);
        if (days > subscription.reminderDaysBefore) {
            await this.skipEmail(notification, now);
            return;
        }

        const html: string = EmailTemplates.SubscriptionDueSoonEmail(
            translator, user.name, {
                name: subscription.name, 
                amount: Money.toDecimalString(subscription.amount), 
                nextChargeDate: subscription.nextChargeDate, 
                days: days
            });
        const subject: string = `Jeseb Hub - ${translator.translate(
            "notifications.email.subscriptionSubject")}`;

        await this.sendEmail(notification, user, subject, html, now);
    }

    async dispatchEmails(now: Date = new Date()): Promise<void> {
        const pending: Notification[] = await this.notifications.getPendingEmails(50);

        for (const notification of pending) {
            if (!notification.id || !notification.idUser) continue;

            let user: User;
            try {
                user = await this.users.get(notification.idUser);
            } catch {
                continue;
            }

            const channels = getNotificationConfig(user.config).channels;
            if (!channels.email || !this.emailSender.enabled) {
                await this.skipEmail(notification, now);
                continue;
            }

            // el job corre cada hora, pero cada usuario recibe correos solo en
            // una franja razonable de su hora local
            if (!NotificationService.isSendHour(user.config?.timeZone, now)) 
                continue;

            const locale: "en" | "es" = (user.config?.locale === "es") ? "es" : "en";
            const translator = new TranslatorI18nRepository(locale);

            if (notification.kind === "debt.dueSoon")
                await this.dispatchDebtEmail(notification, user, translator, now);
            else if (notification.kind === "budget.nearLimit" || 
                notification.kind === "budget.exceeded")
                await this.dispatchBudgetEmail(notification, user, translator, now);
            else if (notification.kind === "subscription.dueSoon")
                await this.dispatchSubscriptionEmail(
                    notification, user, translator, now);
            else
                await this.skipEmail(notification, now);
        }
    }

    async list(idUser: string, limit?: number, page?: number): Promise<Pagination<Notification>> {
        return this.notifications.getList(idUser, limit, page);
    }
    async unreadCount(idUser: string): Promise<number> {
        return this.notifications.getUnreadCount(idUser);
    }
    async markRead(idUser: string, ids: string[], now: Date = new Date()): Promise<number> {
        return this.notifications.markRead(idUser, ids, now);
    }
    async markAllRead(idUser: string, now: Date = new Date()): Promise<number> {
        return this.notifications.markAllRead(idUser, now);
    }

    async getPreferences(idUser: string): Promise<NotificationPreferencesDto> {
        const user: User = await this.users.get(idUser);
        const config = getNotificationConfig(user.config);

        return {
            inApp: config.channels.inApp, 
            email: config.channels.email, 
            defaultDaysBefore: config.debtDueSoon.defaultDaysBefore, 
            locale: (user.config?.locale === "es") ? "es" : "en", 
            timeZone: user.config?.timeZone ?? "UTC", 
            emailAvailable: this.emailSender.enabled
        };
    }
    async updatePreferences(idUser: string, 
        preferences: NotificationPreferencesInput): Promise<NotificationPreferencesDto> {
        await this.users.updateNotifications(idUser, preferences);

        return this.getPreferences(idUser);
    }
}
