import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

dayjs.extend(dayjsUtc);

// se usa una clave con espacio de nombres para poder sumar presupuestos,
// gastos recurrentes y metas sin tocar la tabla
export type NotificationKind = "debt.dueSoon" | "budget.nearLimit" | 
    "budget.exceeded" | "subscription.dueSoon";
export type EmailStatus = "none" | "pending" | "sent" | "failed" | "skipped";

export interface DebtDueSoonData {
    debtId: string;
    person: string;
    // true = le deben al usuario; false = el usuario debe
    type: boolean;
    // saldo pendiente en decimales, como viaja por la API
    amount: number;
    dueDate: string;
    daysBefore: number;
}

export interface BudgetAlertData {
    budgetId: string;
    category: string;
    // periodo mensual UTC en formato YYYY-MM
    period: string;
    // importes en decimales, como viajan por la API
    amount: number;
    spent: number;
    percent: number;
    alertPercent: number;
    // solo se avisa al acercarse o al superar el limite
    status: "near" | "exceeded";
}

export interface SubscriptionDueSoonData {
    subscriptionId: string;
    name: string;
    // monto de cada cobro en decimales, como viaja por la API
    amount: number;
    frequency: string;
    category: string;
    nextChargeDate: string;
    daysBefore: number;
}

export interface NotificationRow {
    id: string;
    idUser: string;
    kind: string;
    dedupeKey: string;
    data: any;
    inApp: boolean;
    createdAt: Date;
    readAt: Date | null;
    emailStatus: string;
    emailSentAt: Date | null;
    emailAttempts: number;
    emailLastAttemptAt: Date | null;
}

export class Notification {
    public readonly kind: NotificationKind;
    public readonly dedupeKey: string;
    public readonly data: Record<string, any>;
    public readonly inApp: boolean;
    public readonly emailStatus: EmailStatus;

    public readonly id?: string | undefined;
    public readonly idUser?: string | undefined;
    public readonly createdAt?: Date | undefined;
    public readonly readAt?: Date | undefined;
    public readonly emailSentAt?: Date | undefined;
    public readonly emailAttempts: number;
    public readonly emailLastAttemptAt?: Date | undefined;

    constructor(kind: NotificationKind, 
        dedupeKey: string, 
        data: Record<string, any>, 
        inApp: boolean = true, 
        emailStatus: EmailStatus = "none", 
        id?: string | undefined, 
        idUser?: string | undefined, 
        createdAt?: Date | undefined, 
        readAt?: Date | undefined, 
        emailSentAt?: Date | undefined, 
        emailAttempts: number = 0, 
        emailLastAttemptAt?: Date | undefined) {
        this.kind = kind;
        this.dedupeKey = dedupeKey;
        this.data = data;
        this.inApp = inApp;
        this.emailStatus = emailStatus;
        this.id = id;
        this.idUser = idUser;
        this.createdAt = createdAt;
        this.readAt = readAt;
        this.emailSentAt = emailSentAt;
        this.emailAttempts = emailAttempts;
        this.emailLastAttemptAt = emailLastAttemptAt;
    }

    static FromRow(row: NotificationRow): Notification {
        return new Notification(
            row.kind as NotificationKind, 
            row.dedupeKey, 
            row.data as Record<string, any>, 
            row.inApp, 
            row.emailStatus as EmailStatus, 
            row.id, 
            row.idUser, 
            row.createdAt, 
            row.readAt ?? undefined, 
            row.emailSentAt ?? undefined, 
            row.emailAttempts, 
            row.emailLastAttemptAt ?? undefined
        );
    }

    get read(): boolean {
        return this.readAt !== undefined && this.readAt !== null;
    }
    get pendingEmail(): boolean {
        return (this.emailStatus === "pending" || this.emailStatus === "failed") && 
            this.emailAttempts < Notification.MaxEmailAttempts;
    }
    static readonly MaxEmailAttempts: number = 5;

    toDto(): NotificationDto {
        const dto: NotificationDto = {
            id: this.id!, 
            kind: this.kind, 
            data: this.data, 
            createdAt: dayjs.utc(this.createdAt).format("YYYY-MM-DDTHH:mm:ss[Z]"), 
            read: this.read
        };

        if (this.readAt) 
            dto.readAt = dayjs.utc(this.readAt).format("YYYY-MM-DDTHH:mm:ss[Z]");

        return dto;
    }
}

export interface NotificationDto {
    id: string;
    kind: string;
    data: Record<string, any>;
    createdAt: string;
    read: boolean;
    readAt?: string;
}
