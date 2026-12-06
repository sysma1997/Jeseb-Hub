import { ControllerBase } from "../../shared/infrastructure/ControllerBase";
import { UserAuthenticate } from "../../user/infrastructure/UserAuthenticate";
import { TranslatorRepository } from "../../shared/domain/TranslatorRepository";
import { NotificationService } from "../application/NotificationService";
import type { NotificationPreferencesDto } from "../application/NotificationService";
import { Notification } from "../domain/Notification";
import { Pagination } from "../../shared/domain/Pagination";

export class NotificationController extends ControllerBase {
    private readonly service: NotificationService;
    private readonly translator: TranslatorRepository;

    constructor(service: NotificationService, translator: TranslatorRepository) {
        super();
        this.service = service;
        this.translator = translator;
    }

    private getBoolean(value: any, current: boolean, key: string): boolean {
        if (value === undefined) return current;
        if (typeof value !== "boolean") 
            throw new Error(this.translator.translate(key));

        return value;
    }
    private getTimeZone(value: any, current: string): string {
        if (value === undefined) return current;

        const timeZone: string = String(value);
        try {
            new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
        } catch {
            throw new Error(this.translator.translate("notifications.errors.timeZoneInvalid"));
        }

        return timeZone;
    }

    setup(): void {
        this.router.get("/list", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const limit: number | undefined = req.query.limit ? 
                    Number(req.query.limit) : undefined;
                const page: number | undefined = req.query.page ? 
                    Number(req.query.page) : undefined;

                const notifications: Pagination<Notification> = 
                    await this.service.list(idUser, limit, page);
                const unread: number = await this.service.unreadCount(idUser);

                res.json({
                    list: notifications.list.map(notification => notification.toDto()), 
                    pages: notifications.pages, 
                    unread
                });
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.get("/unread", UserAuthenticate, async (req, res) => {
            try {
                const count: number = await this.service.unreadCount(req.user!.id);
                res.json({ count });
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.post("/read", UserAuthenticate, async (req, res) => {
            const ids: string[] = Array.isArray(req.body.ids) ? 
                req.body.ids.filter((id: any) => typeof id === "string" && id.trim() !== "") : [];
            if (ids.length === 0) 
                return res.status(400).send(
                    this.translator.translate("notifications.errors.idsRequired"));

            try {
                await this.service.markRead(req.user!.id, ids);
                res.send(this.translator.translate("notifications.success.read"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.post("/read-all", UserAuthenticate, async (req, res) => {
            try {
                await this.service.markAllRead(req.user!.id);
                res.send(this.translator.translate("notifications.success.allRead"));
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.get("/preferences", UserAuthenticate, async (req, res) => {
            try {
                const preferences: NotificationPreferencesDto = 
                    await this.service.getPreferences(req.user!.id);
                res.json(preferences);
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });

        this.router.put("/preferences", UserAuthenticate, async (req, res) => {
            try {
                const idUser: string = req.user!.id;
                const current: NotificationPreferencesDto = 
                    await this.service.getPreferences(idUser);

                const inApp: boolean = this.getBoolean(
                    req.body.inApp, current.inApp, "notifications.errors.inAppInvalid");
                const email: boolean = this.getBoolean(
                    req.body.email, current.email, "notifications.errors.emailInvalid");
                if (email && !current.emailAvailable) 
                    throw new Error(this.translator.translate("notifications.errors.emailNotConfigured"));

                const defaultDaysBefore: number = (req.body.defaultDaysBefore === undefined) ? 
                    current.defaultDaysBefore : Number(req.body.defaultDaysBefore);
                if (!Number.isSafeInteger(defaultDaysBefore) || 
                    defaultDaysBefore < 0 || defaultDaysBefore > 365)
                    throw new Error(this.translator.translate(
                        "notifications.errors.defaultDaysInvalid"));

                const locale: string = (req.body.locale === undefined) ? 
                    current.locale : String(req.body.locale);
                if (locale !== "en" && locale !== "es")
                    throw new Error(this.translator.translate(
                        "notifications.errors.localeInvalid"));

                const timeZone: string = this.getTimeZone(req.body.timeZone, current.timeZone);

                const preferences: NotificationPreferencesDto = 
                    await this.service.updatePreferences(idUser, {
                        inApp, 
                        email, 
                        defaultDaysBefore, 
                        locale: locale as "en" | "es", 
                        timeZone
                    });

                res.json({
                    ...preferences, 
                    message: this.translator.translate(
                        "notifications.success.preferencesUpdated")
                });
            } catch (err: any) {
                if (err instanceof Error) res.status(400).send(err.message);
            }
        });
    }
}
