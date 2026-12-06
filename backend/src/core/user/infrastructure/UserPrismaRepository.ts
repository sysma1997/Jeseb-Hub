import { PrismaClient, Prisma } from "../../../generated/prisma/client";
import { v4 as Uuid } from "uuid";
import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";
import bcrypt from "bcryptjs";

import { User } from "../domain/User";
import type { NotificationPreferencesInput, UserConfig } from "../domain/User";
import { UserRepository } from "../domain/UserRepository";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";

dayjs.extend(dayjsUtc);

export class UserPrismaRepository implements UserRepository {
    private readonly prisma: PrismaClient;
    private readonly translator: TranslatorRepository;

    constructor(prisma: PrismaClient, translator: TranslatorRepository) {
        this.prisma = prisma;
        this.translator = translator;
    }
    
    private parse(user: { 
        id: string, 
        email: string, 
        name: string, 
        password: string, 
        createAt: Date, 
        lastUpdate: Date | null, 
        profile: string | null, 
        config: Prisma.JsonValue | null
    }): User {
        const lastUpdate = (user.lastUpdate) ? user.lastUpdate : undefined;
        const config: UserConfig | undefined = (user.config) ? user.config as unknown as UserConfig : undefined;

        return new User(this.translator, user.name, user.email, user.password, user.createAt, 
            user.id, lastUpdate, 
            user.profile ?? undefined, config);
    }

    async register(user: User): Promise<void> {
        const exists = await this.prisma.user.findUnique({ 
            where: { email: user.email } 
        });
        if (exists) 
            throw new Error(this.translator.translate("users.errors.emailExists", { email: user.email }));

        const hashedPassword = await bcrypt.hash(user.password, 10);
        await this.prisma.user.create({
            data: {
                id: user.id ?? Uuid(), 
                name: user.name, 
                email: user.email, 
                password: hashedPassword, 
                createAt: user.createAt, 
            }
        });
    }
    async recoverPassword(id: string, password: string): Promise<void> {
        const hashedPassword = await bcrypt.hash(password, 10);
        await this.prisma.user.update({
            where: { id }, 
            data: {
                password: hashedPassword
            }
        });
    }
    
    async updateProfile(id: string, profile: string | undefined): Promise<void> {
        await this.prisma.user.update({
            where: { id }, 
            data: {
                profile: profile ?? null
            }
        });
    }
    async updateName(id: string, name: string): Promise<void> {
        await this.prisma.user.update({
            where: { id }, 
            data: {
                name: name, 
                lastUpdate: dayjs.utc().toDate()
            }
        });
    }
    async updateEmail(id: string, email: string): Promise<void> {
        const exists = await this.prisma.user.findUnique({ where: { email }});
        if (exists) throw new Error(this.translator.translate("users.errors.emailAlreadyExists", { email }));

        await this.prisma.user.update({
            where: { id }, 
            data: {
                email: email, 
                lastUpdate: dayjs.utc().toDate()
            }
        });
    }
    async updatePassword(id: string, currentPassword: string, newPassword: string): Promise<void> {
        const user = await this.prisma.user.findUnique({ where: { id } });
        if (!user) throw new Error(this.translator.translate("users.errors.notFound"));
        const valid: boolean = await bcrypt.compare(currentPassword, user.password);
        if (!valid) throw new Error(this.translator.translate("users.errors.passwordIncorrect"));

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await this.prisma.user.update({
            where: { id }, 
            data: {
                password: hashedPassword, 
                lastUpdate: dayjs.utc().toDate()
            }
        });
    }
    async updateTwoStep(id: string, config: UserConfig): Promise<void> {
        const user = await this.prisma.user.findUnique({ where: { id } });
        if (!user) throw new Error(this.translator.translate("users.errors.notFound"));

        // se conservan las demas claves del config (notificaciones, idioma, zona)
        // en vez de reemplazar el objeto completo
        const current = (user.config ?? {}) as unknown as UserConfig;
        const merged: UserConfig = {
            ...current,
            twoStep: {
                active: config.twoStep.active, 
                type: config.twoStep.type
            }
        };

        await this.prisma.user.update({
            where: { id }, 
            data: {
                config: merged as unknown as Prisma.InputJsonValue
            }
        });
    }
    async updateNotifications(id: string, preferences: NotificationPreferencesInput): Promise<void> {
        const user = await this.prisma.user.findUnique({ where: { id } });
        if (!user) throw new Error(this.translator.translate("users.errors.notFound"));

        const current = (user.config ?? {}) as unknown as UserConfig;
        const merged: UserConfig = {
            ...current,
            twoStep: current.twoStep ?? { active: false, type: "Email" },
            notifications: {
                channels: {
                    inApp: preferences.inApp,
                    email: preferences.email
                },
                debtDueSoon: {
                    defaultDaysBefore: preferences.defaultDaysBefore
                }
            }
        };

        if (preferences.locale !== undefined) merged.locale = preferences.locale;
        if (preferences.timeZone !== undefined) merged.timeZone = preferences.timeZone;

        await this.prisma.user.update({
            where: { id }, 
            data: {
                config: merged as unknown as Prisma.InputJsonValue
            }
        });
    }

    async deleteAllData(id: string): Promise<void> {
        await this.prisma.notification.deleteMany({
            where: { idUser: id }
        });
        await this.prisma.budget.deleteMany({
            where: { idUser: id }
        });
        await this.prisma.debtPayment.deleteMany({
            where: { idUser: id }
        });
        await this.prisma.debt.deleteMany({
            where: { idUser: id }
        });
        await this.prisma.transaction.deleteMany({
            where: { idUser: id }
        });
        await this.prisma.account.deleteMany({
            where: { idUser: id }
        });
        await this.prisma.category.deleteMany({
            where: { idUser: id }
        });
    }

    async login(email: string, password: string): Promise<User> {
        const user = await this.prisma.user.findUnique({ where: { email } });
        if (!user) throw new Error(this.translator.translate("users.errors.emailNotFound", { email }));
        const valid: boolean = await bcrypt.compare(password, user.password);
        if (!valid) throw new Error(this.translator.translate("users.errors.passwordIncorrect"));

        return this.parse(user);
    }

    async get(id: string): Promise<User> {
        const user = await this.prisma.user.findUnique({ where: { id } });
        if (!user) throw new Error(this.translator.translate("users.errors.notFound"));

        return this.parse(user);
    }
    async getWithEmail(email: string): Promise<User | undefined> {
        const user = await this.prisma.user.findUnique({ where: { email } });
        if (!user) return undefined;

        return this.parse(user);
    }
}