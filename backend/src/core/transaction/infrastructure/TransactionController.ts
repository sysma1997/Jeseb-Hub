import { v4 as Uuid } from "uuid";
import dayjs from "dayjs";
import "dayjs/plugin/utc";

import { ControllerBase } from "../../shared/infrastructure/ControllerBase";
import { Transaction } from "../domain/Transaction";
import type { TransactionFilter } from "../domain/TransactionFilter";
import { TransactionRepository } from "../domain/TransactionRepository";
import { TransactionService } from "../application/TransactionService";
import { TransferService } from "../application/TransferService";
import { Budget } from "../../budget/domain/Budget";
import { NotificationService } from "../../notification/application/NotificationService";
import { UserAuthenticate } from "../../user/infrastructure/UserAuthenticate";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { Money } from "../../shared/domain/Money";
import { MessageBuilder } from "../../shared/domain/MessageBuilder"; 
import { compare } from "bcryptjs";

export class TransactionController extends ControllerBase {
    private readonly repository: TransactionRepository;
    private readonly service: TransactionService;
    private readonly transferService: TransferService;
    private readonly translator: TranslatorRepository;
    private readonly notifications: NotificationService;

    constructor(repository: TransactionRepository, 
        service: TransactionService, 
        transferService: TransferService, 
        translator: TranslatorRepository,
        notifications: NotificationService) {
        super();
        this.repository = repository;
        this.service = service;
        this.transferService = transferService;
        this.translator = translator;
        this.notifications = notifications;
    }

    // Las notificaciones son best-effort: un fallo al evaluarlas no debe hacer
    // que la transaccion ya guardada responda como error.
    private async evaluateBudgets(idUser: string, dates: Date[]): Promise<void> {
        const periods = Array.from(new Set(dates
            .filter(date => date instanceof Date && !Number.isNaN(date.getTime()))
            .map(date => Budget.CurrentPeriod(date))));
        if (periods.length === 0) return;

        try {
            await this.notifications.createBudgetAlerts(idUser, periods);
        } catch (err: any) {
            console.warn(`Could not evaluate budgets: ${err?.message ?? "unknown error"}.`);
        }
    }

    setup() {
        this.router.post("/transfer", UserAuthenticate, async (req, res) => {
            if (!req.body.from || 
                !req.body.to || 
                !req.body.value || 
                !req.body.date) {
                const message = new MessageBuilder();

                if (!req.body.from) message.add(this.translator.translate("transfers.errors.fromRequired"));
                if (!req.body.to) message.add(this.translator.translate("transfers.errors.toRequired"));
                if (!req.body.value) message.add(this.translator.translate("transfers.errors.valueRequired"));
                if (!req.body.date) message.add(this.translator.translate("transfers.errors.dateRequired"));

                return res.status(400).send(message.toString());
            }

            try {
                const idUser: string = req.user!.id;
                const from: string = req.body.from;
                const to: string = req.body.to;
                // la API habla en decimales y el dominio en centavos
                const value: number = Money.toCents(req.body.value);
                const date: Date = dayjs.utc(req.body.date).toDate();
                const description: string | undefined = req.body.description ?? undefined;

                await this.transferService.transfer(idUser, from, to, value, date, description);
                res.status(201).send(this.translator.translate("transfers.success.transferAdded"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
        this.router.delete("/transfer/:id", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string = this.getQueryString(req.params.id!);

                await this.transferService.deleteTransfer(idUser, id);
                res.send(this.translator.translate("transfers.success.transferDeleted"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
        this.router.post("/add", UserAuthenticate, async (req, res) => {
            if (!req.body.date || 
                (req.body.type === undefined || req.body.type === null) || 
                !req.body.account || 
                !req.body.value) {
                const message = new MessageBuilder();

                if (!req.body.date) {
                    message.add(this.translator.translate("transactions.errors.dateRequired"));
                }
                if (req.body.type === undefined || req.body.type === null) 
                    message.add(this.translator.translate("transactions.errors.typeRequired"));
                if (!req.body.account) message.add(this.translator.translate("transactions.errors.accountRequired"));
                if (!req.body.value) message.add(this.translator.translate("transactions.errors.valueRequired"));

                return res.status(400).send(message.toString());
            }

            try {
                const id: string | undefined = req.body.id ?? Uuid();
                const idUser: string = req.user!.id;
                const date: Date = dayjs.utc(req.body.date).toDate();
                const type: boolean = req.body.type;
                const account: string = req.body.account;
                // la API habla en decimales y el dominio en centavos
                const value: number = Money.toCents(req.body.value);
                const category: string | undefined = req.body.category ?? undefined;
                const description: string | undefined = req.body.description ?? undefined;

                const transaction = new Transaction(this.translator, date, type, account, 
                    value, 
                    id, idUser, 
                    category, description);
                await this.service.add(transaction);
                await this.evaluateBudgets(idUser, [transaction.date]);

                res.status(201).send(this.translator.translate("transactions.success.transactionAdded"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
        this.router.put("/update", UserAuthenticate, async (req, res) => {
            if (!req.body.id || 
                !req.body.date || 
                (req.body.type === undefined || req.body.type === null) || 
                !req.body.account || 
                !req.body.value) {
                const message = new MessageBuilder();

                if (!req.body.id) message.add(this.translator.translate("transactions.errors.idRequired"));
                if (!req.body.data) message.add(this.translator.translate("transactions.errors.dateRequired"));
                if (req.body.type === undefined || req.body.type === null) 
                    message.add(this.translator.translate("transactions.errors.typeRequired"));
                if (!req.body.account) message.add(this.translator.translate("transactions.errors.accountRequired"));
                if (!req.body.value) message.add(this.translator.translate("transactions.errors.valueRequired"));
                
                return res.status(400).send(message.toString());
            }

            try {
                const id: string = req.body.id;
                const idUser: string = req.user!.id;
                const date: Date = dayjs.utc(req.body.date).toDate();
                const type: boolean = req.body.type;
                const account: string = req.body.account;
                // la API habla en decimales y el dominio en centavos
                const value: number = Money.toCents(req.body.value);
                const category: string | undefined = req.body.category ?? undefined;
                const description: string | undefined = req.body.description ?? undefined;

                const transaction = new Transaction(this.translator, date, type, account, 
                    value, 
                    id, idUser, 
                    category, description);

                // el periodo anterior tambien debe reevaluarse al mover el gasto
                let previous: Date | undefined;
                try {
                    previous = (await this.repository.get(idUser, id)).date;
                } catch {
                    previous = undefined;
                }

                await this.service.update(transaction);
                await this.evaluateBudgets(idUser, 
                    previous ? [previous, transaction.date] : [transaction.date]);

                res.status(201).send(this.translator.translate("transactions.success.transactionUpdated"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
        this.router.delete("/delete/:id", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string = this.getQueryString(req.params.id!);

                let previous: Date | undefined;
                try {
                    previous = (await this.repository.get(idUser, id)).date;
                } catch {
                    previous = undefined;
                }

                await this.service.delete(idUser, id);
                if (previous) await this.evaluateBudgets(idUser, [previous]);
                res.send(this.translator.translate("transactions.success.transactionDeleted"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });


        this.router.get("/get/:id", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const id: string = this.getQueryString(req.params.id!);

                const transaction = await this.repository.get(idUser, id);

                res.json(transaction.toDto());
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.get("/list", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;

                const transactions = await this.repository.getList(idUser);
                const list = transactions.list.map(t => t.toDto());
                const pages = transactions.pages;

                res.json({ list, pages });
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
        this.router.get("/list/:limit", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const limit: number = Number(req.params.limit);

                const transactions = await this.repository.getList(idUser, limit);
                const list = transactions.list.map(t => t.toDto());
                const pages = transactions.pages;

                res.json({ list, pages });
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
        this.router.get("/list/:limit/:page", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const limit: number = Number(req.params.limit);
                const page: number = Number(req.params.page);

                const transactions = await this.repository.getList(idUser, limit, page);
                const list = transactions.list.map(t => t.toDto());
                const pages = transactions.pages;

                res.json({ list, pages });
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
        this.router.post("/list/filter", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const filter: TransactionFilter = {};
                filter.dateFrom = req.body.dateFrom ? dayjs.utc(String(req.body.dateFrom)).toDate() : undefined;
                filter.dateTo = req.body.dateTo ? dayjs.utc(String(req.body.dateTo)).toDate() : undefined;
                filter.type = req.body.type !== undefined ? String(req.body.type) === "true" : undefined;
                filter.account = req.body.account ? String(req.body.account) : undefined;
                filter.category = req.body.category ? String(req.body.category) : undefined;
                const limit: number | undefined = req.body.limit ? Number(req.body.limit) : undefined;
                const page: number | undefined = req.body.page ? Number(req.body.page) : undefined;
                
                const transactions = await this.repository.getListFilter(idUser, filter, limit, page);
                const list = transactions.list.map(t => t.toDto());
                const pages = transactions.pages;

                res.json({ list, pages });
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.post("/get/monthly/income", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const filter: TransactionFilter = {};
                filter.dateFrom = req.body.dateFrom ? dayjs.utc(String(req.body.dateFrom)).toDate() : undefined;
                filter.dateTo = req.body.dateTo ? dayjs.utc(String(req.body.dateTo)).toDate() : undefined;
                filter.account = req.body.account ? String(req.body.account) : undefined;
                filter.category = req.body.category ? String(req.body.category) : undefined;
                
                const compareLastMonth = req.body.compareLastMonth ? true : false;

                const income = await this.repository.getMonthlyIncome(idUser, 
                    (filter.dateFrom || filter.dateTo || filter.account || filter.category) ? filter : undefined, 
                    compareLastMonth);

                res.send(income);
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
        this.router.post("/get/monthly/expenses", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const filter: TransactionFilter = {};
                filter.dateFrom = req.body.dateFrom ? dayjs.utc(String(req.body.dateFrom)).toDate() : undefined;
                filter.dateTo = req.body.dateTo ? dayjs.utc(String(req.body.dateTo)).toDate() : undefined;
                filter.account = req.body.account ? String(req.body.account) : undefined;
                filter.category = req.body.category ? String(req.body.category) : undefined;
                
                const compareLastMonth = req.body.compareLastMonth ? true : false;

                const expenses = await this.repository.getMonthlyExpenses(idUser, 
                    (filter.dateFrom || filter.dateTo || filter.account || filter.category) ? filter : undefined, 
                    compareLastMonth);

                res.send(expenses);
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
        this.router.get("/get/balance/evolution", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;

                const balanceEvolution = await this.repository.getBalanceEvolution(idUser);

                res.send(balanceEvolution);
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.post("/import", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const array: any[] = req.body;

                if (!array || !Array.isArray(array)) 
                    return res.status(400).send(this.translator.translate("transactions.errors.invalidFormat"));
                if (array.length > 500) 
                    return res.status(400).send(this.translator.translate("transactions.errors.exceedLimit"));

                const transactions: Transaction[] = [];
                for (let i = 0; i < array.length; i++) {
                    const item = array[i];

                    const id: string = item.id ?? Uuid();
                    const date: Date = dayjs.utc(item.date).toDate();
                    const type: boolean = item.type;
                    const account: string = item.account;
                    const value: number = Money.toCents(item.value);
                    const category: string | undefined = item.category ?? undefined;
                    const description: string | undefined = item.description ?? undefined;

                    const transaction = new Transaction(this.translator, date, type, account, 
                        value, 
                        id, idUser, 
                        category, description);
                    transactions.push(transaction);
                }

                await this.service.addRange(idUser, transactions);
                await this.evaluateBudgets(idUser, transactions.map(t => t.date));
                res.status(201).send(this.translator.translate("transactions.success.transactionsAdded"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
        this.router.get("/export", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const limit: number = 500;

                const totalTransactions = await this.repository.getCount(idUser);
                if (totalTransactions === 0) return res.status(400).send(this.translator.translate("transactions.errors.noTransactionsToExport"));

                res.setHeader("Content-Type", "application/json");
                res.setHeader("Transfer-Encoding", "chunked");

                const totalChunks = Math.ceil(totalTransactions / limit);
                let page: number = 1;

                while (true) {
                    const transactions = await this.repository.getList(idUser, limit, page);
                    if (transactions.list.length === 0) break;
                    
                    const chunkData = {
                        chunk: page, 
                        chunks: totalChunks, 
                        list: transactions.list.map(t => t.toDto())
                    };
                    res.write(JSON.stringify(chunkData) + "\n");

                    page++;
                }

                res.end();
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
    }
}