import { describe, it, expect, beforeEach } from "@jest/globals";
import { mockDeep, mockReset, DeepMockProxy } from "jest-mock-extended";
import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import { Budget } from "../../core/budget/domain/Budget";
import { BudgetRepository } from "../../core/budget/domain/BudgetRepository";
import { Debt } from "../../core/debt/domain/Debt";
import { DebtRepository } from "../../core/debt/domain/DebtRepository";
import { Notification } from "../../core/notification/domain/Notification";
import { NotificationRepository } from "../../core/notification/domain/NotificationRepository";
import { NotificationService } from "../../core/notification/application/NotificationService";
import { Subscription } from "../../core/subscription/domain/Subscription";
import { SubscriptionRepository } from "../../core/subscription/domain/SubscriptionRepository";
import { UserRepository } from "../../core/user/domain/UserRepository";
import { EmailSender } from "../../core/shared/domain/EmailSender";
import { mockTranslator } from "../shared/TranslatorMock";

dayjs.extend(dayjsUtc);

describe("Notification Service", () => {
    let notifications: DeepMockProxy<NotificationRepository>;
    let debts: DeepMockProxy<DebtRepository>;
    let budgets: DeepMockProxy<BudgetRepository>;
    let subscriptions: DeepMockProxy<SubscriptionRepository>;
    let users: DeepMockProxy<UserRepository>;
    let emailSender: DeepMockProxy<EmailSender>;
    let service: NotificationService;

    const idUser = "3bff1d1b-e647-47cc-a151-e54b52c1e673";
    const idDebt = "4d511d6e-ea14-4b9b-a40b-b63231e6bb91";
    const idBudget = "9f8a54f2-1cdd-4ddd-9e72-84a7ac1a6f22";
    const idSubscription = "b0d4f5b0-7e02-4f6b-bc2d-c3c0f9a1d7a1";
    const period = "2026-01";
    const now = new Date("2026-01-10T12:00:00.000Z");
    const dueDate = new Date("2026-01-12T00:00:00.000Z");

    const buildDebt = (reminderDaysBefore: number = 3): Debt => 
        new Debt(mockTranslator, "Ana", true, 1250, 
            new Date("2026-01-01T00:00:00.000Z"), 
            idDebt, idUser, undefined, dueDate, 
            0, 0, undefined, reminderDaysBefore);

    const buildSubscription = (reminderDaysBefore?: number): Subscription => 
        new Subscription(mockTranslator, "Internet", 4999, "monthly", "Services", 
            dueDate, true, reminderDaysBefore, undefined, 
            idSubscription, idUser);

    const buildUser = (config?: any): any => ({
        id: idUser, 
        name: "Ana", 
        email: "ana@example.com", 
        config
    });

    beforeEach(() => {
        notifications = mockDeep<NotificationRepository>();
        debts = mockDeep<DebtRepository>();
        budgets = mockDeep<BudgetRepository>();
        subscriptions = mockDeep<SubscriptionRepository>();
        users = mockDeep<UserRepository>();
        emailSender = mockDeep<EmailSender>();

        mockReset(notifications);
        mockReset(debts);
        mockReset(budgets);
        mockReset(subscriptions);
        mockReset(users);
        mockReset(emailSender);

        service = new NotificationService(
            notifications, debts, budgets, subscriptions, users, emailSender);
    });

    it("Creates one reminder when the debt enters its window.", async () => {
        const debt = buildDebt(3);
        debts.getDueReminderCandidates.mockResolvedValue([debt]);
        users.get.mockResolvedValue(buildUser({
            twoStep: { active: false, type: "Email" }, 
            notifications: { debtDueSoon: { inApp: true, email: true, defaultDaysBefore: 3 } }, 
            timeZone: "UTC"
        }));
        (emailSender as any).enabled = true;
        notifications.addMany.mockResolvedValue(1);

        const created = await service.createDueSoon(now);

        expect(created).toBe(1);
        const [list] = notifications.addMany.mock.calls[0];
        expect(list).toHaveLength(1);
        expect(list[0].dedupeKey).toBe("debt:4d511d6e-ea14-4b9b-a40b-b63231e6bb91:2026-01-12:dueSoon");
        expect(list[0].idUser).toBe(idUser);
        expect(list[0].inApp).toBe(true);
        expect(list[0].emailStatus).toBe("pending");
    });

    it("Does not create a reminder outside the configured window.", async () => {
        debts.getDueReminderCandidates.mockResolvedValue([buildDebt(1)]);
        users.get.mockResolvedValue(buildUser({
            twoStep: { active: false, type: "Email" }, 
            notifications: { debtDueSoon: { inApp: true, email: false, defaultDaysBefore: 3 } }
        }));
        notifications.addMany.mockResolvedValue(0);

        await service.createDueSoon(now);

        const [list] = notifications.addMany.mock.calls[0];
        expect(list).toHaveLength(0);
    });

    it("Skips paid debts even if they are inside the window.", async () => {
        const paid = new Debt(mockTranslator, "Ana", true, 1250, 
            new Date("2026-01-01T00:00:00.000Z"), 
            idDebt, idUser, undefined, dueDate, 
            1250, 1, undefined, 3);
        debts.getDueReminderCandidates.mockResolvedValue([paid]);
        notifications.addMany.mockResolvedValue(0);

        await service.createDueSoon(now);

        const [list] = notifications.addMany.mock.calls[0];
        expect(list).toHaveLength(0);
        expect(users.get).not.toHaveBeenCalled();
    });

    it("Sends the email and marks it as sent.", async () => {
        const debt = buildDebt(3);
        const notification = new Notification("debt.dueSoon", 
            `debt:${idDebt}:2026-01-12:dueSoon`, {
                debtId: idDebt, person: "Ana", type: true, 
                amount: 12.5, dueDate: "2026-01-12T00:00:00Z", daysBefore: 3
            }, true, "pending", "notification-1", idUser);
        notifications.getPendingEmails.mockResolvedValue([notification]);
        users.get.mockResolvedValue(buildUser({
            twoStep: { active: false, type: "Email" }, 
            notifications: { debtDueSoon: { inApp: true, email: true, defaultDaysBefore: 3 } }, 
            locale: "en", 
            timeZone: "UTC"
        }));
        debts.get.mockResolvedValue(debt);
        (emailSender as any).enabled = true;
        emailSender.send.mockResolvedValue(undefined);

        await service.dispatchEmails(now);

        expect(emailSender.send).toHaveBeenCalledTimes(1);
        expect(emailSender.send.mock.calls[0][0]).toBe("ana@example.com");
        expect(notifications.markEmailSent).toHaveBeenCalledWith(
            idUser, "notification-1", now);
    });

    it("Skips the email when the channel is disabled.", async () => {
        const notification = new Notification("debt.dueSoon", 
            `debt:${idDebt}:2026-01-12:dueSoon`, {
                debtId: idDebt, person: "Ana", type: true, 
                amount: 12.5, dueDate: "2026-01-12T00:00:00Z", daysBefore: 3
            }, true, "pending", "notification-1", idUser);
        notifications.getPendingEmails.mockResolvedValue([notification]);
        users.get.mockResolvedValue(buildUser({
            twoStep: { active: false, type: "Email" }, 
            notifications: { debtDueSoon: { inApp: true, email: false, defaultDaysBefore: 3 } }
        }));
        (emailSender as any).enabled = true;

        await service.dispatchEmails(now);

        expect(emailSender.send).not.toHaveBeenCalled();
        expect(notifications.markEmailSkipped).toHaveBeenCalledWith(
            idUser, "notification-1", now);
    });

    it("Creates a near alert when spending reaches the budget threshold.", async () => {
        const budget = new Budget(mockTranslator, "Food", period, 10000, 80, idBudget, idUser);
        budgets.getList.mockResolvedValue([budget]);
        budgets.getSpending.mockResolvedValue([
            { category: "Food", spent: 8500, transactionCount: 3 }
        ]);
        users.get.mockResolvedValue(buildUser({
            twoStep: { active: false, type: "Email" }, 
            notifications: { channels: { inApp: true, email: false } }, 
            locale: "en", 
            timeZone: "UTC"
        }));
        notifications.addMany.mockResolvedValue(1);

        const created = await service.createBudgetAlerts(idUser, [period]);

        expect(created).toBe(1);
        const [list] = notifications.addMany.mock.calls[0];
        expect(list).toHaveLength(1);
        expect(list[0].kind).toBe("budget.nearLimit");
        expect(list[0].dedupeKey).toBe(`budget:${idBudget}:2026-01:near`);
        expect(list[0].data).toMatchObject({
            budgetId: idBudget, 
            category: "Food", 
            period, 
            amount: 100, 
            spent: 85, 
            percent: 85, 
            status: "near"
        });
    });

    it("Creates an exceeded alert when spending passes the limit.", async () => {
        const budget = new Budget(mockTranslator, "Food", period, 10000, 80, idBudget, idUser);
        budgets.getList.mockResolvedValue([budget]);
        budgets.getSpending.mockResolvedValue([
            { category: "Food", spent: 12500, transactionCount: 5 }
        ]);
        users.get.mockResolvedValue(buildUser({
            twoStep: { active: false, type: "Email" }, 
            notifications: { channels: { inApp: true, email: true } }
        }));
        (emailSender as any).enabled = true;
        notifications.addMany.mockResolvedValue(1);

        await service.createBudgetAlerts(idUser, [period]);

        const [list] = notifications.addMany.mock.calls[0];
        expect(list[0].kind).toBe("budget.exceeded");
        expect(list[0].dedupeKey).toBe(`budget:${idBudget}:2026-01:exceeded`);
        expect(list[0].emailStatus).toBe("pending");
        expect(list[0].data.status).toBe("exceeded");
    });

    it("Does not create a budget alert when spending is still below the threshold.", async () => {
        const budget = new Budget(mockTranslator, "Food", period, 10000, 80, idBudget, idUser);
        budgets.getList.mockResolvedValue([budget]);
        budgets.getSpending.mockResolvedValue([
            { category: "Food", spent: 2000, transactionCount: 1 }
        ]);
        users.get.mockResolvedValue(buildUser({
            twoStep: { active: false, type: "Email" }, 
            notifications: { channels: { inApp: true, email: false } }
        }));

        const created = await service.createBudgetAlerts(idUser, [period]);

        expect(created).toBe(0);
        expect(notifications.addMany).not.toHaveBeenCalled();
    });

    it("Sends a budget email while the alert is still valid.", async () => {
        const notification = new Notification("budget.nearLimit", 
            `budget:${idBudget}:2026-01:near`, {
                budgetId: idBudget, category: "Food", period, 
                amount: 100, spent: 85, percent: 85, alertPercent: 80, status: "near"
            }, true, "pending", "notification-2", idUser);
        notifications.getPendingEmails.mockResolvedValue([notification]);
        users.get.mockResolvedValue(buildUser({
            twoStep: { active: false, type: "Email" }, 
            notifications: { channels: { inApp: true, email: true } }, 
            locale: "es", 
            timeZone: "UTC"
        }));
        budgets.get.mockResolvedValue(
            new Budget(mockTranslator, "Food", period, 10000, 80, idBudget, idUser));
        budgets.getSpending.mockResolvedValue([
            { category: "Food", spent: 8500, transactionCount: 3 }
        ]);
        (emailSender as any).enabled = true;
        emailSender.send.mockResolvedValue(undefined);

        await service.dispatchEmails(now);

        expect(emailSender.send).toHaveBeenCalledTimes(1);
        expect(notifications.markEmailSent).toHaveBeenCalledWith(
            idUser, "notification-2", now);
    });

    it("Creates one reminder when a subscription enters its window.", async () => {
        subscriptions.getDueReminderCandidates.mockResolvedValue([
            buildSubscription(3)
        ]);
        users.get.mockResolvedValue(buildUser({
            twoStep: { active: false, type: "Email" }, 
            notifications: { channels: { inApp: true, email: true } }, 
            timeZone: "UTC"
        }));
        (emailSender as any).enabled = true;
        notifications.addMany.mockResolvedValue(1);

        const created = await service.createSubscriptionDueSoon(now);

        expect(created).toBe(1);
        const [list] = notifications.addMany.mock.calls[0];
        expect(list).toHaveLength(1);
        expect(list[0].kind).toBe("subscription.dueSoon");
        expect(list[0].dedupeKey).toBe(
            `subscription:${idSubscription}:2026-01-12:dueSoon`);
        expect(list[0].data).toMatchObject({
            subscriptionId: idSubscription, 
            name: "Internet", 
            amount: 49.99, 
            category: "Services", 
            daysBefore: 3
        });
        expect(list[0].emailStatus).toBe("pending");
    });

    it("Does not create a subscription reminder outside its window.", async () => {
        subscriptions.getDueReminderCandidates.mockResolvedValue([
            buildSubscription(1)
        ]);
        users.get.mockResolvedValue(buildUser({
            twoStep: { active: false, type: "Email" }, 
            notifications: { channels: { inApp: true, email: false } }
        }));
        notifications.addMany.mockResolvedValue(0);

        await service.createSubscriptionDueSoon(now);

        const [list] = notifications.addMany.mock.calls[0];
        expect(list).toHaveLength(0);
    });

    it("Sends a subscription email while the charge is still valid.", async () => {
        const notification = new Notification("subscription.dueSoon", 
            `subscription:${idSubscription}:2026-01-12:dueSoon`, {
                subscriptionId: idSubscription, name: "Internet", amount: 49.99, 
                frequency: "monthly", category: "Services", 
                nextChargeDate: "2026-01-12T00:00:00Z", daysBefore: 3
            }, true, "pending", "notification-3", idUser);
        notifications.getPendingEmails.mockResolvedValue([notification]);
        users.get.mockResolvedValue(buildUser({
            twoStep: { active: false, type: "Email" }, 
            notifications: { channels: { inApp: true, email: true } }, 
            locale: "en", 
            timeZone: "UTC"
        }));
        subscriptions.get.mockResolvedValue(buildSubscription(3));
        (emailSender as any).enabled = true;
        emailSender.send.mockResolvedValue(undefined);

        await service.dispatchEmails(now);

        expect(emailSender.send).toHaveBeenCalledTimes(1);
        expect(notifications.markEmailSent).toHaveBeenCalledWith(
            idUser, "notification-3", now);
    });
});
