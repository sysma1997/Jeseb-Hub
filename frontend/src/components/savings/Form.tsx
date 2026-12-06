import { useEffect, useRef, useState, type FormEvent } from "react";
import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";
import { v4 as Uuid } from "uuid";

import { SavingsGoal } from "../../core/savings/domain/SavingsGoal";
import type { SavingsGoalProgress } from "../../core/savings/domain/SavingsGoal";
import type { SavingsRepository } from "../../core/savings/domain/SavingsRepository";
import { SavingsApiRepository } from "../../core/savings/infrastructure/SavingsApiRepository";

import { MessageBuilder } from "../../core/shared/domain/MessageBuilder";
import { Money } from "../../core/shared/domain/Money";
import { Attach, Detach, Notify } from "../../core/shared/domain/Subject";
import { t } from "../../core/shared/infrastructure/i18n";

import { Modal } from "../shared/Modal";

import "../../styles/savings/form.css";

dayjs.extend(dayjsUtc);

const repository: SavingsRepository = new SavingsApiRepository();

export const Form = () => {
    const [open, setOpen] = useState<boolean>(false);
    const [editing, setEditing] = useState<SavingsGoalProgress | undefined>(undefined);
    const [saving, setSaving] = useState<boolean>(false);
    const nameRef = useRef<HTMLInputElement>(null);

    const [name, setName] = useState<string>("");
    const [targetAmount, setTargetAmount] = useState<string>("");
    const [targetDate, setTargetDate] = useState<string>("");

    const reset = () => {
        setEditing(undefined);
        setName("");
        setTargetAmount("");
        setTargetDate("");
        setSaving(false);
    };

    useEffect(() => {
        const openAdd = () => {
            reset();
            setOpen(true);
        };
        const openUpdate = (goal: SavingsGoalProgress) => {
            setEditing(goal);
            setName(goal.name);
            setTargetAmount(String(goal.targetAmount));
            setTargetDate(goal.targetDate ? dayjs.utc(goal.targetDate).format("YYYY-MM-DD") : "");
            setSaving(false);
            setOpen(true);
        };

        Attach("savings:add:request", openAdd);
        Attach("savings:update:request", openUpdate);
        return () => {
            Detach("savings:add:request", openAdd);
            Detach("savings:update:request", openUpdate);
        };
    }, []);

    useEffect(() => {
        if (open) nameRef.current?.focus();
    }, [open]);

    const close = () => {
        if (saving) return;
        setOpen(false);
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();

        const title: string = t(editing ? "savings.form.updateTitle" : "savings.form.addTitle");
        const messages = new MessageBuilder();

        const nameValue: string = name.trim();
        if (!nameValue) messages.add(t("savings.form.nameRequired"));

        let amountCents: number = 0;
        if (!targetAmount.trim()) messages.add(t("savings.form.targetAmountRequired"));
        else {
            try {
                amountCents = Money.toCents(targetAmount);
                if (amountCents <= 0) messages.add(t("savings.form.targetAmountRequired"));
            } catch {
                messages.add(t("savings.form.targetAmountRequired"));
            }
        }

        let date: Date | undefined = undefined;
        if (targetDate.trim()) {
            const parsed = dayjs.utc(targetDate);
            if (!parsed.isValid()) messages.add(t("savings.form.targetDateInvalid"));
            else date = parsed.toDate();
        }

        if (messages.toString()) {
            window.showAlert(messages.toString(), title);
            return;
        }

        setSaving(true);
        try {
            const goal = new SavingsGoal(nameValue, Money.fromCents(amountCents), date, 
                editing?.id ?? Uuid(), undefined);
            if (editing) await repository.update(goal);
            else await repository.add(goal);

            setOpen(false);
            Notify("savings:changed");
            window.showAlert(t(editing ? 
                "savings.update.response" : "savings.add.response"), title);
        } catch (err: any) {
            if (err instanceof Error) {
                console.error(err);
                window.showAlert(err.message, title);
            }
        } finally {
            setSaving(false);
        }
    };

    return <Modal title={t(editing ? "savings.form.updateTitle" : "savings.form.addTitle")}
        open={open} onClose={close} size="wide"
        footer={<>
            <button type="button" className="btn-danger" onClick={close} disabled={saving}>
                {t("shared.cancel")}
            </button>
            <button type="submit" form="savingsForm" className="btn-primary" disabled={saving}>
                {saving ? t("shared.saving") : t(editing ? "shared.update" : "shared.add")}
            </button>
        </>}>
        <form id="savingsForm" className="savingsForm" onSubmit={submit}>
            <div className="field savingsFormName">
                <label className="label" htmlFor="savingsFormName">
                    {t("savings.form.name")}: *
                </label>
                <input id="savingsFormName" className="input" type="text" ref={nameRef}
                    maxLength={120} value={name} onChange={e => setName(e.target.value)} />
            </div>

            <div className="field">
                <label className="label" htmlFor="savingsFormAmount">
                    {t("savings.form.targetAmount")}: *
                </label>
                <input id="savingsFormAmount" className="input" type="number" min="0.01" step="0.01"
                    inputMode="decimal" value={targetAmount}
                    onChange={e => setTargetAmount(e.target.value)} />
            </div>

            <div className="field">
                <label className="label" htmlFor="savingsFormDate">
                    {t("savings.form.targetDate")}:
                </label>
                <input id="savingsFormDate" className="input" type="date"
                    value={targetDate} onChange={e => setTargetDate(e.target.value)} />
                <p className="savingsFormHint">{t("savings.form.targetDateHint")}</p>
            </div>

            <p className="savingsFormHint savingsFormMandatory">{t("savings.form.mandatory")}</p>
        </form>
    </Modal>;
};
