import { useEffect, useState, type FormEvent } from "react";
import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";
import { Icon } from "@iconify/react";
import { v4 as Uuid } from "uuid";

import type { SavingsGoalProgress } from "../../core/savings/domain/SavingsGoal";
import { SavingsContribution } from "../../core/savings/domain/SavingsContribution";
import type { SavingsRepository } from "../../core/savings/domain/SavingsRepository";
import { SavingsApiRepository } from "../../core/savings/infrastructure/SavingsApiRepository";

import { FormatNumber } from "../../core/shared/domain/FormatNumber";
import { MessageBuilder } from "../../core/shared/domain/MessageBuilder";
import { Money } from "../../core/shared/domain/Money";
import { Attach, Detach, Notify } from "../../core/shared/domain/Subject";
import { t } from "../../core/shared/infrastructure/i18n";

import { Modal } from "../shared/Modal";

import "../../styles/savings/detail.css";

dayjs.extend(dayjsUtc);

const repository: SavingsRepository = new SavingsApiRepository();

export const Detail = () => {
    const [open, setOpen] = useState<boolean>(false);
    const [goal, setGoal] = useState<SavingsGoalProgress | undefined>(undefined);
    const [contributions, setContributions] = useState<SavingsContribution[]>([]);
    const [loaded, setLoaded] = useState<boolean>(false);
    const [refresh, setRefresh] = useState<number>(0);

    const [amount, setAmount] = useState<string>("");
    const [date, setDate] = useState<string>("");
    const [note, setNote] = useState<string>("");
    const [saving, setSaving] = useState<boolean>(false);

    useEffect(() => {
        const show = (selected: SavingsGoalProgress) => {
            setGoal(selected);
            setContributions([]);
            setLoaded(false);
            setAmount("");
            setNote("");
            setDate(dayjs().format("YYYY-MM-DD"));
            setSaving(false);
            setOpen(true);
        };

        Attach("savings:detail:request", show);
        return () => Detach("savings:detail:request", show);
    }, []);

    useEffect(() => {
        if (!open || !goal) return;

        let active = true;
        repository.getContributions(goal.id)
            .then((data: SavingsContribution[]) => {
                if (!active) return;
                setContributions(data);
                setLoaded(true);
            })
            .catch((err: any) => {
                if (!active) return;
                if (err instanceof Error) {
                    console.error(err);
                    window.showAlert(err.message);
                }
                setLoaded(true);
            });

        return () => {
            active = false;
        };
    }, [open, goal?.id, refresh]);

    const close = () => {
        if (saving) return;
        setOpen(false);
    };

    const addContribution = async (event: FormEvent) => {
        event.preventDefault();
        if (!goal) return;

        const title: string = t("savings.detail.title");
        const messages = new MessageBuilder();

        let amountCents: number = 0;
        if (!amount.trim()) messages.add(t("savings.detail.amountRequired"));
        else {
            try {
                amountCents = Money.toCents(amount);
                if (amountCents <= 0) messages.add(t("savings.detail.amountRequired"));
            } catch {
                messages.add(t("savings.detail.amountRequired"));
            }
        }

        const parsedDate = dayjs.utc(date);
        if (!date.trim() || !parsedDate.isValid()) 
            messages.add(t("savings.detail.dateRequired"));

        if (messages.toString()) {
            window.showAlert(messages.toString(), title);
            return;
        }

        setSaving(true);
        try {
            const contribution = new SavingsContribution(parsedDate.toDate(), 
                Money.fromCents(amountCents), goal.id, Uuid(), undefined, 
                note.trim() || undefined);

            await repository.addContribution(contribution);

            setAmount("");
            setNote("");
            setDate(dayjs().format("YYYY-MM-DD"));
            setRefresh(value => value + 1);
            Notify("savings:changed");

            window.showAlert(t("savings.detail.added"), title);
        } catch (err: any) {
            if (err instanceof Error) {
                console.error(err);
                window.showAlert(err.message, title);
            }
        } finally {
            setSaving(false);
        }
    };

    const deleteContribution = (contribution: SavingsContribution) => {
        if (!goal || !contribution.id) return;

        window.showConfirm(
            t("savings.detail.delete.confirm"), 
            t("savings.detail.delete.title"), 
            async () => {
                try {
                    await repository.deleteContribution(goal.id, contribution.id!);
                    setRefresh(value => value + 1);
                    Notify("savings:changed");

                    window.showAlert(t("savings.detail.delete.response"), 
                        t("savings.detail.delete.title"));
                } catch (err: any) {
                    if (err instanceof Error) {
                        console.error(err);
                        window.showAlert(err.message);
                    }
                }
            });
    };

    const savedCents: number = loaded ? 
        contributions.reduce((sum, item) => sum + Money.toCents(item.amount), 0) : 
        (goal ? Money.toCents(goal.saved) : 0);
    const targetCents: number = goal ? Money.toCents(goal.targetAmount) : 0;
    const percent: number = (targetCents > 0) ? 
        Math.round((savedCents * 100) / targetCents) : 0;
    const completed: boolean = targetCents > 0 && savedCents >= targetCents;

    return <Modal title={t("savings.detail.title")}
        open={open} onClose={close} size="wide"
        footer={<button type="button" className="btn-primary" onClick={close}>
            {t("shared.close")}
        </button>}>
        {goal && <>
            <div className="savingsDetailHeader">
                <h3 className="savingsDetailName">{goal.name}</h3>
                <span className={`savingsStatus ${completed ? "completed" : "active"}`}>
                    {t(`savings.status.${completed ? "completed" : "active"}`)}
                </span>
            </div>

            <div className="savingsDetailAmounts">
                <span className="savingsDetailSaved">{FormatNumber(Money.fromCents(savedCents))}</span>
                <span className="savingsDetailTarget">
                    {t("savings.ofAmount", { amount: FormatNumber(goal.targetAmount) })}
                </span>
            </div>

            <div className="savingsProgress" role="progressbar"
                aria-valuenow={Math.min(percent, 100)} aria-valuemin={0} aria-valuemax={100}
                aria-label={t("savings.progressLabel", { name: goal.name })}>
                <div className={`savingsProgressBar${completed ? " completed" : ""}`}
                    style={{ width: `${Math.min(Math.max(percent, 0), 100)}%` }} />
            </div>

            {completed ? <p className="savingsDetailMessage is-completed">
                {t("savings.reached")}
            </p> : <p className="savingsDetailMessage">
                {t("savings.remaining", { 
                    amount: FormatNumber(Money.fromCents(Math.max(targetCents - savedCents, 0)))
                })}
            </p>}

            <section className="savingsContributions" aria-labelledby="savingsContributionsTitle">
                <h4 id="savingsContributionsTitle">{t("savings.detail.history")}</h4>

                <form className="savingsContributionForm" onSubmit={addContribution}>
                    <div className="savingsContributionFields">
                        <div className="field">
                            <label className="label" htmlFor="savingsContributionAmount">
                                {t("savings.detail.amount")}:
                            </label>
                            <input id="savingsContributionAmount" className="input" type="number"
                                min="0.01" step="0.01" inputMode="decimal" value={amount}
                                onChange={e => setAmount(e.target.value)} />
                        </div>
                        <div className="field">
                            <label className="label" htmlFor="savingsContributionDate">
                                {t("savings.detail.date")}:
                            </label>
                            <input id="savingsContributionDate" className="input" type="date"
                                value={date} onChange={e => setDate(e.target.value)} />
                        </div>
                        <div className="field savingsContributionNote">
                            <label className="label" htmlFor="savingsContributionNote">
                                {t("savings.detail.note")}:
                            </label>
                            <input id="savingsContributionNote" className="input" type="text"
                                maxLength={200} placeholder={t("savings.detail.notePlaceholder")}
                                value={note} onChange={e => setNote(e.target.value)} />
                        </div>
                    </div>
                    <button type="submit" className="btn-primary" disabled={saving}>
                        <Icon icon="material-symbols:add-2-rounded" />
                        {saving ? t("shared.saving") : t("savings.detail.add")}
                    </button>
                </form>

                {!loaded && <p className="savingsContributionsLoading">{t("shared.loading")}</p>}

                {loaded && contributions.length === 0 && 
                    <p className="savingsContributionsEmpty">{t("savings.detail.empty")}</p>}

                {loaded && contributions.length > 0 && <ul className="savingsContributionList">
                    {contributions.map((contribution: SavingsContribution) => 
                        <li className="savingsContributionItem" key={contribution.id}>
                            <div className="savingsContributionInfo">
                                <span className="savingsContributionAmount">
                                    {FormatNumber(contribution.amount)}
                                </span>
                                <span className="savingsContributionMeta">
                                    {dayjs.utc(contribution.date).format("DD/MM/YYYY")}
                                    {contribution.note ? ` · ${contribution.note}` : ""}
                                </span>
                            </div>
                            <button type="button" className="savingsContributionDelete"
                                aria-label={t("savings.detail.delete.title")}
                                title={t("savings.detail.delete.title")}
                                onClick={() => deleteContribution(contribution)}>
                                <Icon icon="solar:trash-bin-2-bold" />
                            </button>
                        </li>)}
                </ul>}
            </section>
        </>}
    </Modal>;
};
