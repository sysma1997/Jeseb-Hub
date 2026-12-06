import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";

import { SavingsGoal } from "../domain/SavingsGoal";
import { SavingsContribution } from "../domain/SavingsContribution";
import { SavingsService } from "../application/SavingsService";
import type { SavingsListDto } from "../application/SavingsService";
import { ControllerBase } from "../../shared/infrastructure/ControllerBase";
import { UserAuthenticate } from "../../user/infrastructure/UserAuthenticate";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { Money } from "../../shared/domain/Money";

dayjs.extend(dayjsUtc);

export class SavingsController extends ControllerBase {
    private readonly service: SavingsService;
    private readonly translator: TranslatorRepository;

    constructor(service: SavingsService, translator: TranslatorRepository) {
        super();
        this.service = service;
        this.translator = translator;
    }

    private getAmount(value: any): number {
        if (value === undefined || value === null || value === "")
            throw new Error(this.translator.translate("savings.errors.targetAmountRequired"));

        try {
            const amount: number = Money.toCents(value);
            if (amount <= 0) 
                throw new Error(this.translator.translate("savings.errors.targetAmountRequired"));

            return amount;
        } catch {
            throw new Error(this.translator.translate("savings.errors.targetAmountRequired"));
        }
    }
    private getContributionAmount(value: any): number {
        if (value === undefined || value === null || value === "")
            throw new Error(this.translator.translate("savings.errors.contributionAmountRequired"));

        try {
            const amount: number = Money.toCents(value);
            if (amount <= 0) 
                throw new Error(this.translator.translate("savings.errors.contributionAmountRequired"));

            return amount;
        } catch {
            throw new Error(this.translator.translate("savings.errors.contributionAmountRequired"));
        }
    }
    private getTargetDate(value: any): Date | undefined {
        // vacio/null significa que la meta no tiene fecha objetivo
        if (value === undefined || value === null || value === "") return undefined;

        const date = dayjs.utc(String(value));
        if (!date.isValid()) 
            throw new Error(this.translator.translate("savings.errors.targetDateInvalid"));

        return date.toDate();
    }
    private getContributionDate(value: any): Date {
        if (value === undefined || value === null || value === "")
            return new Date();

        const date = dayjs.utc(String(value));
        if (!date.isValid()) 
            throw new Error(this.translator.translate("savings.errors.contributionDateInvalid"));

        return date.toDate();
    }

    setup(): void {
        this.router.post("/add", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string | undefined = req.body.id ?? undefined;
                const name: string = String(req.body.name ?? "").trim();
                const targetAmount: number = this.getAmount(req.body.targetAmount);
                const targetDate: Date | undefined = this.getTargetDate(req.body.targetDate);

                const goal = new SavingsGoal(this.translator, name, targetAmount, 
                    targetDate, id, idUser);

                await this.service.add(goal);
                res.status(201).send(this.translator.translate("savings.success.goalAdded"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.put("/update", UserAuthenticate, async (req, res) => {
            if (!req.body.id) 
                return res.status(400).send(this.translator.translate("savings.errors.idRequired"));

            try {
                const idUser: string = req.user!.id;
                const current: SavingsGoal = await this.service.get(idUser, req.body.id);

                const name: string = (req.body.name !== undefined) ? 
                    String(req.body.name).trim() : current.name;
                const targetAmount: number = (req.body.targetAmount !== undefined) ? 
                    this.getAmount(req.body.targetAmount) : current.targetAmount;
                const targetDate: Date | undefined = (req.body.targetDate !== undefined) ? 
                    this.getTargetDate(req.body.targetDate) : current.targetDate;

                const goal = new SavingsGoal(this.translator, name, targetAmount, 
                    targetDate, current.id, current.idUser, 
                    current.createdAt, current.updatedAt);

                await this.service.update(goal);
                res.send(this.translator.translate("savings.success.goalUpdated"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.delete("/delete/:id", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string = this.getQueryString(req.params.id!);

                await this.service.delete(idUser, id);
                res.send(this.translator.translate("savings.success.goalDeleted"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.get("/get/:id", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string = this.getQueryString(req.params.id!);

                const goal: SavingsGoal = await this.service.get(idUser, id);
                res.json(goal.toDto());
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.get("/list", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const result: SavingsListDto = await this.service.getProgress(idUser);
                res.json(result);
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.post("/contribution/add", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string | undefined = req.body.id ?? undefined;
                const idGoal: string = String(req.body.idGoal ?? "").trim();
                const amount: number = this.getContributionAmount(req.body.amount);
                const date: Date = this.getContributionDate(req.body.date);
                const note: string | undefined = (req.body.note === undefined || 
                    req.body.note === null) ? undefined : 
                    String(req.body.note).trim() || undefined;

                const contribution = new SavingsContribution(this.translator, 
                    date, amount, idGoal, id, idUser, note);

                await this.service.addContribution(contribution);
                res.status(201).send(this.translator.translate("savings.success.contributionAdded"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.get("/contribution/list/:idGoal", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const idGoal: string = this.getQueryString(req.params.idGoal!);

                const contributions: SavingsContribution[] = 
                    await this.service.getContributions(idUser, idGoal);
                res.json(contributions.map(contribution => contribution.toDto()));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.delete("/contribution/delete/:idGoal/:id", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const idGoal: string = this.getQueryString(req.params.idGoal!);
                const id: string = this.getQueryString(req.params.id!);

                await this.service.deleteContribution(idUser, idGoal, id);
                res.send(this.translator.translate("savings.success.contributionDeleted"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
    }
}
