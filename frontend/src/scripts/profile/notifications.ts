import { User } from "../../core/user/domain/User";
import type { NotificationRepository } from "../../core/notification/domain/NotificationRepository";
import { t, getLocale, type Locale } from "../../core/shared/infrastructure/i18n";

const inApp = document.getElementById("iNInApp") as HTMLInputElement | null;
const email = document.getElementById("iNEmail") as HTMLInputElement | null;
const emailDesc = document.getElementById("sNEmailDesc") as HTMLSpanElement | null;
const defaultDays = document.getElementById("iNDefaultDays") as HTMLInputElement | null;
const localeSelect = document.getElementById("sNLocale") as HTMLSelectElement | null;
const timeZone = document.getElementById("iNTimeZone") as HTMLInputElement | null;
const save = document.getElementById("btnNSave") as HTMLButtonElement | null;

export const setup = async (user: User, repository: NotificationRepository) => {
    if (!inApp || !email || !defaultDays || !localeSelect || !timeZone || !save) return;

    let emailAvailable: boolean = false;
    try {
        const preferences = await repository.getPreferences();

        emailAvailable = preferences.emailAvailable;
        inApp.checked = preferences.inApp;
        email.checked = preferences.email && emailAvailable;
        email.disabled = !emailAvailable;
        defaultDays.value = String(preferences.defaultDaysBefore);
        if (emailDesc)
            emailDesc.textContent = (emailAvailable) ? 
                t("profile.notifications.emailDesc") : 
                t("profile.notifications.emailUnavailable");
    } catch (err: any) {
        // si la API no responde se dejan los valores por defecto del formulario
        if (err instanceof Error) console.error(err);
        return;
    }

    // el config del usuario manda; si aún no tiene idioma o zona guardados se
    // proponen los del navegador para no enviar correos en otro idioma
    const currentLocale: Locale = (user.config?.locale === "en" || user.config?.locale === "es") ? 
        user.config.locale : getLocale();
    localeSelect.value = currentLocale;
    timeZone.value = user.config?.timeZone ?? 
        Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";

    save.onclick = async () => {
        const days: number = Number(defaultDays.value);
        if (!Number.isSafeInteger(days) || days < 0 || days > 365) {
            window.showAlert(t("profile.notifications.invalidDays"));
            return;
        }
        // una zona vacía cae a la del navegador; el backend valida el resto
        const zone: string = timeZone.value.trim() || 
            Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

        save.classList.add("is-loading");
        save.disabled = true;
        try {
            const result = await repository.updatePreferences({
                inApp: inApp.checked, 
                email: email.checked && emailAvailable, 
                defaultDaysBefore: days, 
                locale: localeSelect.value as Locale, 
                timeZone: zone
            });

            window.showAlert(result.message ?? t("shared.accept"), t("notifications.title"));
        } catch (err: any) {
            if (err instanceof Error) {
                console.error(err);
                window.showAlert(err.message, t("notifications.title"));
            }
        } finally {
            save.classList.remove("is-loading");
            save.disabled = false;
        }
    };
};
