import { useEffect, useRef, useState, type FormEvent } from "react";
import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";
import { v4 as Uuid } from "uuid";

import { Subscription, SubscriptionFrequencies } 
    from "../../core/subscription/domain/Subscription";
import type { SubscriptionFrequency, SubscriptionViewDto } 
    from "../../core/subscription/domain/Subscription";
import type { SubscriptionRepository } 
    from "../../core/subscription/domain/SubscriptionRepository";
import { SubscriptionApiRepository } 
    from "../../core/subscription/infrastructure/SubscriptionApiRepository";
import { Category } from "../../core/category/domain/Category";
import { CategoryApiRepository } 
    from "../../core/category/infrastructure/CategoryApiRepository";

import { MessageBuilder } from "../../core/shared/domain/MessageBuilder";
import { Money } from "../../core/shared/domain/Money";
import { Attach, Detach, Notify } from "../../core/shared/domain/Subject";
import { t } from "../../core/shared/infrastructure/i18n";

import { Modal } from "../shared/Modal";

import "../../styles/subscriptions/form.css";

dayjs.extend(dayjsUtc);

const repository: SubscriptionRepository = new SubscriptionApiRepository();
const categoryRepository = new CategoryApiRepository();

export const Form = () => {
    const [open, setOpen] = useState<boolean>(false);
    const [editing, setEditing] = useState<SubscriptionViewDto | undefined>(undefined);
    const [saving, setSaving] = useState<boolean>(false);
    const nameRef = useRef<HTMLInputElement>(null);

    const [categories, setCategories] = useState<Category[]>([]);
    const [name, setName] = useState<string>("");
    const [amount, setAmount] = useState<string>("");
    const [frequency, setFrequency] = useState<SubscriptionFrequency>("monthly");
    const [category, setCategory] = useState<string>("");
    const [nextChargeDate, setNextChargeDate] = useState<string>("");
    const [reminderDays, setReminderDays] = useState<string>("3");
    const [notes, setNotes] = useState<string>("");
    const [active, setActive] = useState<boolean>(true);

    const reset = () => {
        setEditing(undefined);
        setName("");
        setAmount("");
        setFrequency("monthly");
        setCategory(categories[0]?.name ?? "");
        setNextChargeDate(dayjs().add(1, "month").format("YYYY-MM-DD"));
        setReminderDays("3");
        setNotes("");
        setActive(true);
        setSaving(false);
    };

    useEffect(() => {
        categoryRepository.getList(100)
            .then((data) => setCategories(data.list))
            .catch((err: any) => {
                if (err instanceof Error) console.error(err);
            });
    }, []);

    useEffect(() => {
        if (categories.length > 0 && !category)
            setCategory(categories[0].name);
    }, [categories, category]);

    useEffect(() => {
        const openAdd = () => {
            reset();
            setOpen(true);
        };
        const openUpdate = (subscription: SubscriptionViewDto) => {
            setEditing(subscription);
            setName(subscription.name);
            setAmount(String(subscription.amount));
            setFrequency(subscription.frequency as SubscriptionFrequency);
            setCategory(subscription.category);
            setNextChargeDate(dayjs.utc(subscription.nextChargeDate)
                .format("YYYY-MM-DD"));
            setReminderDays(subscription.reminderDaysBefore === undefined || 
                subscription.reminderDaysBefore === null ? 
                "" : String(subscription.reminderDaysBefore));
            setNotes(subscription.notes ?? "");
            setActive(subscription.active ?? true);
            setSaving(false);
            setOpen(true);
        };

        Attach("subscription:add:request", openAdd);
        Attach("subscription:update:request", openUpdate);
        return () => {
            Detach("subscription:add:request", openAdd);
            Detach("subscription:update:request", openUpdate);
        };
    }, [categories]);

    useEffect(() => {
        if (open) nameRef.current?.focus();
    }, [open]);

    const close = () => {
        if (saving) return;
        setOpen(false);
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();

        const title: string = t(editing ? 
            "subscriptions.form.updateTitle" : "subscriptions.form.addTitle");
        const messages = new MessageBuilder();

        const nameValue: string = name.trim();
        if (!nameValue) messages.add(t("subscriptions.form.nameRequired"));

        let amountCents: number = 0;
        if (!amount.trim()) messages.add(t("subscriptions.form.amountRequired"));
        else {
            try {
                amountCents = Money.toCents(amount);
                if (amountCents <= 0) 
                    messages.add(t("subscriptions.form.amountRequired"));
            } catch {
                messages.add(t("subscriptions.form.amountRequired"));
            }
        }

        if (!SubscriptionFrequencies.includes(frequency))
            messages.add(t("subscriptions.form.frequencyInvalid"));

        const categoryValue: string = category.trim();
        if (!categoryValue) 
            messages.add(t("subscriptions.form.categoryRequired"));

        let date: Date | undefined = undefined;
        if (!nextChargeDate.trim()) 
            messages.add(t("subscriptions.form.nextChargeDateRequired"));
        else {
            const parsed = dayjs.utc(nextChargeDate);
            if (!parsed.isValid()) 
                messages.add(t("subscriptions.form.nextChargeDateInvalid"));
            else date = parsed.toDate();
        }

        let reminder: number | undefined = undefined;
        if (reminderDays.trim()) {
            const parsedReminder: number = Number(reminderDays);
            if (!Number.isSafeInteger(parsedReminder) || 
                parsedReminder < 0 || parsedReminder > 365)
                messages.add(t("subscriptions.form.reminderDaysInvalid"));
            else reminder = parsedReminder;
        }

        if (messages.toString()) {
            window.showAlert(messages.toString(), title);
            return;
        }

        setSaving(true);
        try {
            const subscription = new Subscription(nameValue, 
                Money.fromCents(amountCents), frequency, categoryValue, date!, 
                active, reminder, notes.trim() || undefined, 
                editing?.id ?? Uuid(), undefined);

            if (editing) await repository.update(subscription);
            else await repository.add(subscription);

            setOpen(false);
            Notify("subscription:changed");
            window.showAlert(t(editing ? 
                "subscriptions.update.response" : "subscriptions.add.response"), title);
        } catch (err: any) {
            if (err instanceof Error) {
                console.error(err);
                window.showAlert(err.message, title);
            }
        } finally {
            setSaving(false);
        }
    };

    return <Modal title={t(editing ? 
        "subscriptions.form.updateTitle" : "subscriptions.form.addTitle")}
        open={open} onClose={close} size="wide"
        footer={<>
            <button type="button" className="btn-danger" onClick={close} disabled={saving}>
                {t("shared.cancel")}
            </button>
            <button type="submit" form="subscriptionsForm" className="btn-primary" 
                disabled={saving}>
                {saving ? t("shared.saving") : 
                    t(editing ? "shared.update" : "shared.add")}
            </button>
        </>}>
        <form id="subscriptionsForm" className="subscriptionsForm" onSubmit={submit}>
            <div className="field subscriptionsFormName">
                <label className="label" htmlFor="subscriptionsFormName">
                    {t("subscriptions.form.name")}: *
                </label>
                <input id="subscriptionsFormName" className="input" type="text" ref={nameRef}
                    maxLength={120} value={name} 
                    onChange={e => setName(e.target.value)} />
            </div>

            <div className="field">
                <label className="label" htmlFor="subscriptionsFormAmount">
                    {t("subscriptions.form.amount")}: *
                </label>
                <input id="subscriptionsFormAmount" className="input" type="number" 
                    min="0.01" step="0.01" inputMode="decimal" value={amount}
                    onChange={e => setAmount(e.target.value)} />
            </div>

            <div className="field">
                <label className="label" htmlFor="subscriptionsFormFrequency">
                    {t("subscriptions.form.frequency")}: *
                </label>
                <select id="subscriptionsFormFrequency" className="input" 
                    value={frequency} 
                    onChange={e => setFrequency(e.target.value as SubscriptionFrequency)}>
                    {SubscriptionFrequencies.map(item => (
                        <option key={item} value={item}>
                            {t(`subscriptions.frequency.${item}`)}
                        </option>
                    ))}
                </select>
            </div>

            <div className="field">
                <label className="label" htmlFor="subscriptionsFormCategory">
                    {t("subscriptions.form.category")}: *
                </label>
                <select id="subscriptionsFormCategory" className="input" 
                    value={category} onChange={e => setCategory(e.target.value)}
                    disabled={categories.length === 0}>
                    {categories.length === 0 && (
                        <option value="">{t("subscriptions.form.noCategories")}</option>
                    )}
                    {categories.map(item => (
                        <option key={item.id} value={item.name}>{item.name}</option>
                    ))}
                </select>
            </div>

            <div className="field">
                <label className="label" htmlFor="subscriptionsFormDate">
                    {t("subscriptions.form.nextChargeDate")}: *
                </label>
                <input id="subscriptionsFormDate" className="input" type="date"
                    value={nextChargeDate} 
                    onChange={e => setNextChargeDate(e.target.value)} />
            </div>

            <div className="field">
                <label className="label" htmlFor="subscriptionsFormReminder">
                    {t("subscriptions.form.reminderDays")}:
                </label>
                <input id="subscriptionsFormReminder" className="input" type="number" 
                    min="0" max="365" step="1" inputMode="numeric" value={reminderDays}
                    onChange={e => setReminderDays(e.target.value)} />
                <p className="subscriptionsFormHint">
                    {t("subscriptions.form.reminderDaysHint")}
                </p>
            </div>

            <div className="field subscriptionsFormNotes">
                <label className="label" htmlFor="subscriptionsFormNotes">
                    {t("subscriptions.form.notes")}:
                </label>
                <textarea id="subscriptionsFormNotes" className="input" rows={3}
                    maxLength={500} value={notes} 
                    placeholder={t("subscriptions.form.notesPlaceholder")}
                    onChange={e => setNotes(e.target.value)} />
            </div>

            <label className="subscriptionsFormActive">
                <input type="checkbox" checked={active} 
                    onChange={e => setActive(e.target.checked)} />
                <span>
                    <strong>{t("subscriptions.form.active")}</strong>
                    <small>{t("subscriptions.form.activeHint")}</small>
                </span>
            </label>

            {categories.length === 0 && (
                <p className="subscriptionsFormHint subscriptionsFormNoCategories">
                    {t("subscriptions.form.noCategoriesHint")}
                </p>
            )}

            <p className="subscriptionsFormHint subscriptionsFormMandatory">
                {t("subscriptions.form.mandatory")}
            </p>
        </form>
    </Modal>;
};
