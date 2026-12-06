import i18next from "i18next";

import { TranslatorRepository } from "../../domain/TranslatorRepository";

import en from "./locales/en.json";
import es from "./locales/es.json";

const defaultLanguage = "en";

i18next.init({
    resources: {
        en: { translation: en }, 
        es: { translation: es }
    }, 
    lng: defaultLanguage, 
    fallbackLng: defaultLanguage, 
    interpolation: {
        escapeValue: true
    }
});

export default i18next;

export const getLanguageFromRequest = (req: any): string => {
    const acceptLanguage = req.headers["accept-language"];
    if (acceptLanguage) {
        const languages = acceptLanguage.split(",")[0].split("-")[0].toLowerCase();
        if (languages === "es") return "es";
    }

    return defaultLanguage;
};
export class TranslatorI18nRepository implements TranslatorRepository {
    private readonly fixed?: any;
    private readonly locale?: string;

    constructor(locale?: string) {
        // los jobs en segundo plano no tienen peticion HTTP, asi que fijan el
        // idioma por usuario en vez de depender del estado global de i18next
        if (locale === "en" || locale === "es") {
            this.locale = locale;
            this.fixed = i18next.getFixedT(locale);
        }
    }

    translate(key: string, params?: Record<string, any>): string {
        const result = (this.fixed) ? 
            ((params) ? this.fixed(key, params) : this.fixed(key)) : 
            ((params) ? i18next.t(key, params) : i18next.t(key));
        return (typeof result === "string") ? result : key;
    }
    getLocale(): string {
        return this.locale ?? i18next.language;
    }
}