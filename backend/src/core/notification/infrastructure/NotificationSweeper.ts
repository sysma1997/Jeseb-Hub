import { NotificationService } from "../application/NotificationService";

export class NotificationSweeper {
    public static readonly IntervalMs: number = 60 * 60 * 1000;

    constructor(private readonly service: NotificationService, 
        private readonly intervalMs: number = NotificationSweeper.IntervalMs) {}

    async run(now: Date = new Date()): Promise<void> {
        await this.service.createDueSoon(now);
        await this.service.createSubscriptionDueSoon(now);
        // respaldo horario: las transacciones evaluan el presupuesto al crearse,
        // pero los abonos de deudas o cambios externos pueden escaparse
        await this.service.createBudgetAlertsForAll(now);
        await this.service.dispatchEmails(now);
    }
    start(): NodeJS.Timeout {
        // cada barrido usa la hora actual: si se capturara la fecha de arranque,
        // los vencimientos y la franja horaria de los correos nunca avanzarían
        const run = () => this.run(new Date()).catch((err: any) => 
            console.warn(`Could not process notifications: ${err?.message ?? "unknown error"}.`));

        // igual que SessionSweeper: se ejecuta al arrancar y luego por intervalo.
        // El indice unico evita duplicados y el estado del correo evita reenvios.
        run();

        return setInterval(run, this.intervalMs);
    }
}
