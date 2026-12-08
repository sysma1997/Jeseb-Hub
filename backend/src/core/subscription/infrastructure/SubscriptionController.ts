import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import { Subscription } from "../domain/Subscription";
import type { SubscriptionFrequency } from "../domain/Subscription";
import { SubscriptionService } from "../application/SubscriptionService";
import type { SubscriptionListDto } from "../application/SubscriptionService";
import { ControllerBase } from "../../shared/infrastructure/ControllerBase";
import { UserAuthenticate } from "../../user/infrastructure/UserAuthenticate";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { Money } from "../../shared/domain/Money";

dayjs.extend(dayjsUtc);

export class SubscriptionController extends ControllerBase {
    private readonly service: SubscriptionService;
    private readonly translator: TranslatorRepository;

    constructor(service: SubscriptionService, translator: TranslatorRepository) {
        super();
        this.service = service;
        this.translator = translator;
    }

    private getAmount(value: any): number {
        if (value === undefined || value === null || value === "")
            throw new Error(this.translator.translate("subscriptions.errors.amountRequired"));

        try {
            const amount: number = Money.toCents(value);
            if (amount <= 0) 
                throw new Error(this.translator.translate("subscriptions.errors.amountRequired"));

            return amount;
        } catch {
            throw new Error(this.translator.translate("subscriptions.errors.amountRequired"));
        }
    }

    private getFrequency(value: any): SubscriptionFrequency {
        const frequency: string = String(value ?? "").trim();
        if (!Subscription.IsValidFrequency(frequency))
            throw new Error(this.translator.translate("subscriptions.errors.frequencyInvalid"));

        return frequency;
    }

    private getDate(value: any): Date {
        if (value === undefined || value === null || value === "")
            throw new Error(this.translator.translate(
                "subscriptions.errors.nextChargeDateRequired"));

        const date = dayjs.utc(String(value));
        if (!date.isValid())
            throw new Error(this.translator.translate(
                "subscriptions.errors.nextChargeDateInvalid"));

        return date.toDate();
    }

    private getReminderDays(value: any): number | undefined {
        if (value === undefined || value === null || value === "") return undefined;

        const days: number = Number(value);
        if (!Number.isSafeInteger(days) || days < 0 || days > 365)
            throw new Error(this.translator.translate(
                "subscriptions.errors.reminderDaysInvalid"));

        return days;
    }

    private getActive(value: any, fallback: boolean): boolean {
        if (value === undefined) return fallback;

        return value === true || value === "true";
    }

    setup(): void {
        this.router.post("/add", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string | undefined = req.body.id ?? undefined;
                const name: string = String(req.body.name ?? "").trim();
                const amount: number = this.getAmount(req.body.amount);
                const frequency: SubscriptionFrequency = 
                    this.getFrequency(req.body.frequency);
                const category: string = String(req.body.category ?? "").trim();
                const nextChargeDate: Date = this.getDate(req.body.nextChargeDate);
                const active: boolean = this.getActive(req.body.active, true);
                const reminderDaysBefore: number | undefined = 
                    this.getReminderDays(req.body.reminderDaysBefore);
                const notes: string | undefined = (req.body.notes === undefined || 
                    req.body.notes === null) ? undefined : 
                    String(req.body.notes).trim() || undefined;

                const subscription = new Subscription(this.translator, name, amount, 
                    frequency, category, nextChargeDate, active, 
                    reminderDaysBefore, notes, id, idUser);

                await this.service.add(subscription);
                res.status(201).send(
                    this.translator.translate("subscriptions.success.added"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.put("/update", UserAuthenticate, async (req, res) => {
            if (!req.body.id) 
                return res.status(400).send(
                    this.translator.translate("subscriptions.errors.idRequired"));

            try {
                const idUser: string = req.user!.id;
                const current: Subscription = 
                    await this.service.get(idUser, String(req.body.id));

                const name: string = (req.body.name !== undefined) ? 
                    String(req.body.name).trim() : current.name;
                const amount: number = (req.body.amount !== undefined) ? 
                    this.getAmount(req.body.amount) : current.amount;
                const frequency: SubscriptionFrequency = 
                    (req.body.frequency !== undefined) ? 
                        this.getFrequency(req.body.frequency) : current.frequency;
                const category: string = (req.body.category !== undefined) ? 
                    String(req.body.category).trim() : current.category;
                const nextChargeDate: Date = (req.body.nextChargeDate !== undefined) ? 
                    this.getDate(req.body.nextChargeDate) : current.nextChargeDate;
                const active: boolean = this.getActive(req.body.active, current.active);
                const reminderDaysBefore: number | undefined = 
                    (req.body.reminderDaysBefore !== undefined) ? 
                        this.getReminderDays(req.body.reminderDaysBefore) : 
                        current.reminderDaysBefore;
                const notes: string | undefined = (req.body.notes !== undefined) ? 
                    (req.body.notes === null ? undefined : 
                        String(req.body.notes).trim() || undefined) : current.notes;

                const subscription = new Subscription(this.translator, name, amount, 
                    frequency, category, nextChargeDate, active, 
                    reminderDaysBefore, notes, current.id, current.idUser, 
                    current.createdAt, current.updatedAt);

                await this.service.update(subscription);
                res.send(this.translator.translate("subscriptions.success.updated"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.post("/pay/:id", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string = this.getQueryString(req.params.id!);

                await this.service.markPaid(idUser, id);
                res.send(this.translator.translate("subscriptions.success.paid"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.delete("/delete/:id", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string = this.getQueryString(req.params.id!);

                await this.service.delete(idUser, id);
                res.send(this.translator.translate("subscriptions.success.deleted"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.get("/get/:id", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string = this.getQueryString(req.params.id!);

                const subscription: Subscription = 
                    await this.service.get(idUser, id);
                res.json(subscription.toDto());
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.get("/list", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const result: SubscriptionListDto = 
                    await this.service.getList(idUser);
                res.json(result);
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
    }
}
