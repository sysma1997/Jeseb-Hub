import { useEffect, useRef, useState, type FormEvent } from "react";
import { v4 as Uuid } from "uuid";

import { Budget } from "../../core/budget/domain/Budget";
import type { BudgetProgress } from "../../core/budget/domain/Budget";
import type { BudgetRepository } from "../../core/budget/domain/BudgetRepository";
import { BudgetApiRepository } from "../../core/budget/infrastructure/BudgetApiRepository";
import { Category } from "../../core/category/domain/Category";
import { CategoryApiRepository } from "../../core/category/infrastructure/CategoryApiRepository";

import { MessageBuilder } from "../../core/shared/domain/MessageBuilder";
import { Money } from "../../core/shared/domain/Money";
import { Attach, Detach, Notify } from "../../core/shared/domain/Subject";
import { t } from "../../core/shared/infrastructure/i18n";

import { Modal } from "../shared/Modal";

import "../../styles/budgets/form.css";

const repository: BudgetRepository = new BudgetApiRepository();
const categoryRepository = new CategoryApiRepository();

export const Form = () => {
    const [open, setOpen] = useState<boolean>(false);
    const [editing, setEditing] = useState<BudgetProgress | undefined>(undefined);
    const [saving, setSaving] = useState<boolean>(false);
    const categoryRef = useRef<HTMLSelectElement>(null);

    const [categories, setCategories] = useState<Category[]>([]);
    const [category, setCategory] = useState<string>("");
    const [period, setPeriod] = useState<string>(Budget.CurrentPeriod());
    const [amount, setAmount] = useState<string>("");
    const [alertPercent, setAlertPercent] = useState<string>("80");

    const reset = () => {
        setEditing(undefined);
        setCategory(categories[0]?.name ?? "");
        setPeriod(Budget.CurrentPeriod());
        setAmount("");
        setAlertPercent("80");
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
        const openUpdate = (budget: BudgetProgress) => {
            setEditing(budget);
            setCategory(budget.category);
            setPeriod(budget.period);
            setAmount(budget.amount.toString());
            setAlertPercent(String(budget.alertPercent));
            setSaving(false);
            setOpen(true);
        };

        Attach("budget:add:request", openAdd);
        Attach("budget:update:request", openUpdate);
        return () => {
            Detach("budget:add:request", openAdd);
            Detach("budget:update:request", openUpdate);
        };
    }, [categories]);

    useEffect(() => {
        if (open) categoryRef.current?.focus();
    }, [open]);

    const close = () => {
        if (saving) return;
        setOpen(false);
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();

        const title: string = t(editing ? "budget.form.updateTitle" : "budget.form.addTitle");
        const messages = new MessageBuilder();

        const categoryValue: string = category.trim();
        if (!categoryValue) messages.add(t("budget.form.categoryRequired"));
        if (!Budget.IsValidPeriod(period)) messages.add(t("budget.form.periodRequired"));

        let amountCents: number = 0;
        if (!amount.trim()) messages.add(t("budget.form.amountRequired"));
        else {
            try {
                amountCents = Money.toCents(amount);
                if (amountCents <= 0) messages.add(t("budget.form.amountRequired"));
            } catch {
                messages.add(t("budget.form.amountRequired"));
            }
        }

        const alert: number = Number(alertPercent);
        if (!Number.isSafeInteger(alert) || alert < 1 || alert > 100)
            messages.add(t("budget.form.alertPercentInvalid"));

        if (messages.toString()) {
            window.showAlert(messages.toString(), title);
            return;
        }

        setSaving(true);
        try {
            const budget = new Budget(categoryValue, period, Money.fromCents(amountCents), alert, 
                editing?.id ?? Uuid(), undefined);
            if (editing) await repository.update(budget);
            else await repository.add(budget);

            setOpen(false);
            Notify("budget:changed");
            window.showAlert(t(editing ? "budget.update.response" : "budget.add.response"), title);
        } catch (err: any) {
            if (err instanceof Error) {
                console.error(err);
                window.showAlert(err.message, title);
            }
        } finally {
            setSaving(false);
        }
    };

    return <Modal title={t(editing ? "budget.form.updateTitle" : "budget.form.addTitle")}
        open={open} onClose={close} size="wide"
        footer={<>
            <button type="button" className="btn-danger" onClick={close} disabled={saving}>
                {t("shared.cancel")}
            </button>
            <button type="submit" form="budgetForm" className="btn-primary" disabled={saving}>
                {saving ? t("shared.saving") : t(editing ? "shared.update" : "shared.add")}
            </button>
        </>}>
        <form id="budgetForm" className="budgetForm" onSubmit={submit}>
            <div className="field budgetFormCategory">
                <label className="label" htmlFor="budgetFormCategory">
                    {t("budget.form.category")}: *
                </label>
                <select id="budgetFormCategory" className="input" ref={categoryRef}
                    value={category} onChange={e => setCategory(e.target.value)}
                    disabled={categories.length === 0}>
                    {categories.length === 0 && (
                        <option value="">{t("budget.form.noCategories")}</option>
                    )}
                    {categories.map(item => (
                        <option key={item.id} value={item.name}>{item.name}</option>
                    ))}
                </select>
            </div>

            <div className="field">
                <label className="label" htmlFor="budgetFormPeriod">
                    {t("budget.form.period")}: *
                </label>
                <input id="budgetFormPeriod" className="input" type="month"
                    value={period} onChange={e => setPeriod(e.target.value)} />
            </div>

            <div className="field">
                <label className="label" htmlFor="budgetFormAmount">
                    {t("budget.form.amount")}: *
                </label>
                <input id="budgetFormAmount" className="input" type="number" min="0.01" step="0.01"
                    inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} />
            </div>

            <div className="field">
                <label className="label" htmlFor="budgetFormAlert">
                    {t("budget.form.alertPercent")}:
                </label>
                <input id="budgetFormAlert" className="input" type="number" min="1" max="100" step="1"
                    inputMode="numeric" value={alertPercent}
                    onChange={e => setAlertPercent(e.target.value)} />
                <p className="budgetFormHint">{t("budget.form.alertPercentHint")}</p>
            </div>

            {categories.length === 0 && (
                <p className="budgetFormHint budgetFormNoCategories">
                    {t("budget.form.noCategoriesHint")}
                </p>
            )}

            <p className="budgetFormHint budgetFormMandatory">{t("budget.form.mandatory")}</p>
        </form>
    </Modal>;
};
