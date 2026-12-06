import express from "express";
import cors from "cors";
import { PrismaClient } from "./generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";
import multer from "multer";

import { ControllerBase } from "./core/shared/infrastructure/ControllerBase";

import { translateMiddleware } from "./core/shared/infrastructure/express/translate.middleware";

import { UserRepository } from "./core/user/domain/UserRepository";
import { UserPrismaRepository } from "./core/user/infrastructure/UserPrismaRepository";
import { UserController } from "./core/user/infrastructure/UserController";
import { SessionService, SessionSweeper } from "./core/user/domain/SessionService";
import { PrismaSessionStore } from "./core/user/infrastructure/PrismaSessionStore";
import { SessionContext } from "./core/user/infrastructure/SessionContext";
import { TransactionRepository } from "./core/transaction/domain/TransactionRepository";
import { TransactionPrismaRepository } from "./core/transaction/infrastructure/TransactionPrismaRepository";
import { TransactionService } from "./core/transaction/application/TransactionService";
import { TransferService } from "./core/transaction/application/TransferService";
import { TransactionController } from "./core/transaction/infrastructure/TransactionController";
import { PrismaUnitOfWork } from "./core/shared/infrastructure/PrismaUnitOfWork";
import type { UnitOfWork } from "./core/shared/domain/UnitOfWork";
import { AccountRepository } from "./core/account/domain/AccountRepository";
import { AccountPrismaRepository } from "./core/account/infrastructure/AccountPrismaRepository";
import { AccountController } from "./core/account/infrastructure/AccountController";
import { CategoryRepository } from "./core/category/domain/CategoryRepository";
import { CategoryPrismaRepository } from "./core/category/infrastructure/CategoryPrismaRepository";
import { CategoryController } from "./core/category/infrastructure/CategoryController";
import { ReportRepository } from "./core/reports/domain/ReportRepository";
import { ReportPrismaRepository } from "./core/reports/infrastructure/ReportPrismaRepository";
import { ReportController } from "./core/reports/infrastructure/ReportController";
import { DebtRepository } from "./core/debt/domain/DebtRepository";
import { DebtPrismaRepository } from "./core/debt/infrastructure/DebtPrismaRepository";
import { DebtService } from "./core/debt/application/DebtService";
import { DebtController } from "./core/debt/infrastructure/DebtController";
import { NotificationRepository } from "./core/notification/domain/NotificationRepository";
import { NotificationPrismaRepository } from "./core/notification/infrastructure/NotificationPrismaRepository";
import { NotificationService } from "./core/notification/application/NotificationService";
import { NotificationController } from "./core/notification/infrastructure/NotificationController";
import { NotificationSweeper } from "./core/notification/infrastructure/NotificationSweeper";
import { BudgetRepository } from "./core/budget/domain/BudgetRepository";
import { BudgetPrismaRepository } from "./core/budget/infrastructure/BudgetPrismaRepository";
import { BudgetService } from "./core/budget/application/BudgetService";
import { BudgetController } from "./core/budget/infrastructure/BudgetController";
import { SavingsRepository } from "./core/savings/domain/SavingsRepository";
import { SavingsPrismaRepository } from "./core/savings/infrastructure/SavingsPrismaRepository";
import { SavingsService } from "./core/savings/application/SavingsService";
import { SavingsController } from "./core/savings/infrastructure/SavingsController";
import { SubscriptionRepository } from "./core/subscription/domain/SubscriptionRepository";
import { SubscriptionPrismaRepository } from "./core/subscription/infrastructure/SubscriptionPrismaRepository";
import { SubscriptionService } from "./core/subscription/application/SubscriptionService";
import { SubscriptionController } from "./core/subscription/infrastructure/SubscriptionController";
import { EmailSender } from "./core/shared/domain/EmailSender";
import { ResendEmailSender } from "./core/shared/infrastructure/email/ResendEmailSender";

import { TranslatorRepository } from "./core/shared/domain/TranslatorRepository";
import { TranslatorI18nRepository } from "./core/shared/infrastructure/i18next/index";
import { APP_VERSION } from "./version";

const PORT = process.env.PORT ?? 3000;
const FRONTEND_URL = (process.env.FRONTEND_URL) ?
    process.env.FRONTEND_URL : "http://localhost:8000";

dayjs.extend(dayjsUtc);

const allowedOrigins = [
    "http://localhost:5678",
    FRONTEND_URL,
];

const corsOptions = {
    origin: (origin: any, callback: any) => {
        if (!origin || allowedOrigins.indexOf(origin) !== -1)
            callback(null, true);
        else callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']
};

const translator: TranslatorRepository = new TranslatorI18nRepository();
const connectionString = process.env.DATABASE_URL!;
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const userRepository: UserRepository = new UserPrismaRepository(prisma, translator);
const sessionStore: PrismaSessionStore = new PrismaSessionStore(prisma);
SessionContext.configure(new SessionService(sessionStore));
new SessionSweeper(sessionStore).start();
const userController: ControllerBase = new UserController(userRepository, translator);
const transactionRepository: TransactionRepository = new TransactionPrismaRepository(prisma, translator);
const accountRepository: AccountRepository = new AccountPrismaRepository(prisma, translator);
const accountController: ControllerBase = new AccountController(accountRepository, translator);
const categoryRepository: CategoryRepository = new CategoryPrismaRepository(prisma, translator);
const categoryController: ControllerBase = new CategoryController(categoryRepository, translator);
const unitOfWork: UnitOfWork = new PrismaUnitOfWork(prisma, translator);
const transactionService: TransactionService = new TransactionService(transactionRepository, accountRepository, categoryRepository, translator, unitOfWork);
const transferService: TransferService = new TransferService(unitOfWork, translator);
const reportRepository: ReportRepository = new ReportPrismaRepository(prisma, translator);
const reportController: ControllerBase = new ReportController(reportRepository, translator);
const debtRepository: DebtRepository = new DebtPrismaRepository(prisma, translator);
const debtService: DebtService = new DebtService(translator, unitOfWork);
const debtController: ControllerBase = new DebtController(debtRepository, debtService, translator);
const budgetRepository: BudgetRepository = new BudgetPrismaRepository(prisma, translator);
const budgetService: BudgetService = new BudgetService(budgetRepository, categoryRepository, translator);
const savingsRepository: SavingsRepository = new SavingsPrismaRepository(prisma, translator);
const savingsService: SavingsService = new SavingsService(savingsRepository, translator);
const subscriptionRepository: SubscriptionRepository = 
    new SubscriptionPrismaRepository(prisma, translator);
const subscriptionService: SubscriptionService = 
    new SubscriptionService(subscriptionRepository, categoryRepository, translator);
const emailSender: EmailSender = new ResendEmailSender();
const notificationRepository: NotificationRepository = new NotificationPrismaRepository(prisma);
const notificationService: NotificationService = new NotificationService(
    notificationRepository, debtRepository, budgetRepository, subscriptionRepository, 
    userRepository, emailSender);
const transactionController: ControllerBase = new TransactionController(
    transactionRepository, transactionService, transferService, translator, notificationService);
const budgetController: ControllerBase = new BudgetController(
    budgetRepository, budgetService, translator, notificationService);
const savingsController: ControllerBase = new SavingsController(savingsService, translator);
const subscriptionController: ControllerBase = 
    new SubscriptionController(subscriptionService, translator);
const notificationController: ControllerBase = new NotificationController(notificationService, translator);

userController.setup();
transactionController.setup();
accountController.setup();
categoryController.setup();
reportController.setup();
debtController.setup();
budgetController.setup();
savingsController.setup();
subscriptionController.setup();
notificationController.setup();

// los recordatorios de deudas y suscripciones se evalúan al arrancar y cada
// hora; el trabajo es idempotente gracias al dedupeKey de la tabla notifications
new NotificationSweeper(notificationService).start();

const app = express();

const TRUST_PROXY: string | undefined = process.env.TRUST_PROXY;

// nginx solo sirve el frontend estatico y no hace proxy hacia la API: el navegador
// llama a este servicio directamente, asi que req.ip ya es la direccion real del
// cliente y los limites por IP funcionan sin tocar nada.
// Activar "trust proxy" sin un proxy delante permitiria a cualquiera falsificar
// X-Forwarded-For y evadir esos limites, por eso queda desactivado. Si algun dia
// se pone nginx o un CDN delante, se indica cuantos saltos hay con TRUST_PROXY=1.
if (TRUST_PROXY) app.set("trust proxy", Number(TRUST_PROXY) || TRUST_PROXY);

app.use(translateMiddleware);
app.use(cors(corsOptions));
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ limit: "5mb", extended: true }));
app.use("/uploads", express.static("uploads"));

app.get("/", (_, res) => {
    res.send(`Jeseb Api: v${APP_VERSION.version}`);
});

app.get("/api/version", (_, res) => {
    res.json(APP_VERSION);
});

app.use("/api/user", userController.getRouter());
app.use("/api/transaction", transactionController.getRouter());
app.use("/api/account", accountController.getRouter());
app.use("/api/category", categoryController.getRouter());
app.use("/api/report", reportController.getRouter());
app.use("/api/debt", debtController.getRouter());
app.use("/api/budget", budgetController.getRouter());
app.use("/api/savings", savingsController.getRouter());
app.use("/api/subscription", subscriptionController.getRouter());
app.use("/api/notification", notificationController.getRouter());

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE")
            return res.status(400).send("The file is too large, the limit is 5 MB.");
    }

    next(err);
});

app.listen(PORT, () => {
    console.log(`Jeseb Api: v${APP_VERSION.version}`);
    console.log(`Listen to port: ${PORT}`);
    console.log(`CORS Allowed Origins: ${allowedOrigins.join(", ")}`);
});
