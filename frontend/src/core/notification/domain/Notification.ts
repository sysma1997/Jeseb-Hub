// La forma del aviso la define el backend; el frontend interpreta el campo
// data segun el kind (deudas y presupuestos).
export interface NotificationDto {
    id: string;
    kind: string;
    data: Record<string, any>;
    createdAt: string;
    read: boolean;
    readAt?: string;
}

export interface NotificationListDto {
    list: NotificationDto[];
    pages: number;
    unread: number;
}

export interface NotificationPreferencesDto {
    inApp: boolean;
    email: boolean;
    defaultDaysBefore: number;
    locale: "en" | "es";
    timeZone: string;
    emailAvailable: boolean;
}

export interface NotificationPreferencesInput {
    inApp: boolean;
    email: boolean;
    defaultDaysBefore: number;
    locale: "en" | "es";
    timeZone: string;
}

export interface DebtDueSoonData {
    debtId: string;
    person: string;
    type: boolean;
    amount: number;
    dueDate: string;
    daysBefore: number;
}

export interface BudgetAlertData {
    budgetId: string;
    category: string;
    period: string;
    amount: number;
    spent: number;
    percent: number;
    alertPercent: number;
    status: "near" | "exceeded";
}

export interface SubscriptionDueSoonData {
    subscriptionId: string;
    name: string;
    amount: number;
    frequency: string;
    category: string;
    nextChargeDate: string;
    daysBefore: number;
}

// El backend puede añadir tipos nuevos; la campana ignora los desconocidos.
export type NotificationKind =
    | "debt.dueSoon"
    | "budget.nearLimit"
    | "budget.exceeded"
    | "subscription.dueSoon"
    | string;
