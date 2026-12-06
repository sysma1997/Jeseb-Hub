import { Budget } from "../domain/Budget";
import { BudgetRepository } from "../domain/BudgetRepository";
import { BudgetService } from "../application/BudgetService";
import type { BudgetListDto } from "../application/BudgetService";
import { NotificationService } from "../../notification/application/NotificationService";
import { ControllerBase } from "../../shared/infrastructure/ControllerBase";
import { UserAuthenticate } from "../../user/infrastructure/UserAuthenticate";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { Money } from "../../shared/domain/Money";

export class BudgetController extends ControllerBase {
    private readonly repository: BudgetRepository;
    private readonly service: BudgetService;
    private readonly translator: TranslatorRepository;
    private readonly notifications: NotificationService;

    constructor(repository: BudgetRepository, 
        service: BudgetService, 
        translator: TranslatorRepository,
        notifications: NotificationService) {
        super();
        this.repository = repository;
        this.service = service;
        this.translator = translator;
        this.notifications = notifications;
    }

    // un presupuesto nuevo o editado puede nacer ya cerca o por encima del
    // gasto existente; se evalua sin bloquear la respuesta si falla
    private async evaluateBudgets(idUser: string, periods: string[]): Promise<void> {
        try {
            await this.notifications.createBudgetAlerts(idUser, periods);
        } catch (err: any) {
            console.warn(`Could not evaluate budgets: ${err?.message ?? "unknown error"}.`);
        }
    }

    private getAmount(value: any): number {
        if (value === undefined || value === null || value === "")
            throw new Error(this.translator.translate("budgets.errors.amountRequired"));

        try {
            return Money.toCents(value);
        } catch {
            throw new Error(this.translator.translate("budgets.errors.amountInvalid"));
        }
    }
    private getPeriod(value: any): string {
        const period: string = String(value ?? "").trim();
        if (!Budget.IsValidPeriod(period))
            throw new Error(this.translator.translate("budgets.errors.periodInvalid"));

        return period;
    }

    setup(): void {
        this.router.post("/add", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string | undefined = req.body.id ?? undefined;
                const category: string = String(req.body.category ?? "").trim();
                const period: string = this.getPeriod(req.body.period);
                const amount: number = this.getAmount(req.body.amount);
                const alertPercent: number = (req.body.alertPercent === undefined) ? 
                    80 : Number(req.body.alertPercent);

                const budget = new Budget(this.translator, category, period, amount, 
                    alertPercent, id, idUser);

                await this.service.add(budget);
                await this.evaluateBudgets(idUser, [budget.period]);
                res.status(201).send(this.translator.translate("budgets.success.budgetAdded"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.put("/update", UserAuthenticate, async (req, res) => {
            if (!req.body.id) 
                return res.status(400).send(this.translator.translate("budgets.errors.idRequired"));

            try {
                const idUser: string = req.user!.id;
                const current: Budget = await this.service.get(idUser, req.body.id);

                const category: string = (req.body.category !== undefined) ? 
                    String(req.body.category).trim() : current.category;
                const period: string = (req.body.period !== undefined) ? 
                    this.getPeriod(req.body.period) : current.period;
                const amount: number = (req.body.amount !== undefined) ? 
                    this.getAmount(req.body.amount) : current.amount;
                const alertPercent: number = (req.body.alertPercent !== undefined) ? 
                    Number(req.body.alertPercent) : current.alertPercent;

                const budget = new Budget(this.translator, category, period, amount, 
                    alertPercent, current.id, current.idUser, 
                    current.createdAt, current.updatedAt);

                await this.service.update(budget);
                await this.evaluateBudgets(idUser, [current.period, budget.period]);
                res.send(this.translator.translate("budgets.success.budgetUpdated"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.delete("/delete/:id", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string = this.getQueryString(req.params.id!);

                await this.service.delete(idUser, id);
                res.send(this.translator.translate("budgets.success.budgetDeleted"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.get("/get/:id", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string = this.getQueryString(req.params.id!);

                const budget: Budget = await this.service.get(idUser, id);
                res.json(budget.toDto());
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.get("/list", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const period: string = this.getPeriod(
                    req.query.period ?? Budget.CurrentPeriod());

                const result: BudgetListDto = await this.service.getProgress(idUser, period);
                res.json(result);
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
        this.router.get("/list/:period", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const period: string = this.getPeriod(req.params.period);

                const result: BudgetListDto = await this.service.getProgress(idUser, period);
                res.json(result);
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.post("/copy", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const fromPeriod: string = this.getPeriod(req.body.fromPeriod);
                const toPeriod: string = this.getPeriod(req.body.toPeriod);

                const count: number = await this.service.copy(idUser, fromPeriod, toPeriod);
                if (count > 0) await this.evaluateBudgets(idUser, [toPeriod]);
                res.json({
                    count, 
                    message: this.translator.translate("budgets.success.budgetsCopied", { count })
                });
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
    }
}
