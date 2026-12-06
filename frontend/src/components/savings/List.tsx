import { useEffect, useState } from "react";
import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";
import { Icon } from "@iconify/react";

import type { SavingsGoalProgress, SavingsList } from "../../core/savings/domain/SavingsGoal";
import type { SavingsRepository } from "../../core/savings/domain/SavingsRepository";
import { SavingsApiRepository } from "../../core/savings/infrastructure/SavingsApiRepository";

import { FormatNumber } from "../../core/shared/domain/FormatNumber";
import { Attach, Detach, Notify } from "../../core/shared/domain/Subject";
import { t } from "../../core/shared/infrastructure/i18n";

import { Form } from "./Form";
import { Detail } from "./Detail";

import "../../styles/savings/list.css";

dayjs.extend(dayjsUtc);

const repository: SavingsRepository = new SavingsApiRepository();

const emptyList = (): SavingsList => ({
    list: [], 
    summary: {
        count: 0, 
        activeCount: 0, 
        completedCount: 0, 
        totalTarget: 0, 
        totalSaved: 0, 
        totalRemaining: 0
    }
});

export const List = () => {
    const [data, setData] = useState<SavingsList>(emptyList());
    const [loading, setLoading] = useState<boolean>(true);

    const load = async () => {
        setLoading(true);
        try {
            const result = await repository.getList();
            setData(result);
        } catch (err: any) {
            if (err instanceof Error) {
                console.error(err);
                window.showAlert(err.message);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void load();
    }, []);

    useEffect(() => {
        const changed = () => void load();
        Attach("savings:changed", changed);
        return () => Detach("savings:changed", changed);
    }, []);

    useEffect(() => {
        const add = () => Notify("savings:add:request");
        Attach("sidebar:add", add);
        return () => Detach("sidebar:add", add);
    }, []);

    const deleteGoal = (goal: SavingsGoalProgress) => {
        window.showConfirm(
            t("savings.delete.confirm", { name: goal.name }), 
            t("savings.delete.title"), 
            async () => {
                try {
                    await repository.delete(goal.id);
                    window.showAlert(t("savings.delete.response"), 
                        t("savings.delete.title"), () => void load());
                } catch (err: any) {
                    if (err instanceof Error) {
                        console.error(err);
                        window.showAlert(err.message);
                    }
                }
            });
    };

    const summary = data.summary;

    return <div className="savingsPage">
        <div className="savingsHeader">
            <div>
                <h2 className="savingsTitle">{t("savings.title")}</h2>
                <p className="savingsSubtitle">{t("savings.subtitle")}</p>
            </div>
            <button type="button" className="btn-primary" 
                onClick={() => Notify("savings:add:request")}>
                <Icon icon="material-symbols:add-2-rounded" /> {t("savings.addButton")}
            </button>
        </div>

        <div className="savingsSummary">
            <div className="savingsSummaryCard">
                <span className="savingsSummaryLabel">{t("savings.summary.saved")}</span>
                <span className="savingsSummaryValue">{FormatNumber(summary.totalSaved)}</span>
            </div>
            <div className="savingsSummaryCard">
                <span className="savingsSummaryLabel">{t("savings.summary.target")}</span>
                <span className="savingsSummaryValue">{FormatNumber(summary.totalTarget)}</span>
            </div>
            <div className="savingsSummaryCard">
                <span className="savingsSummaryLabel">{t("savings.summary.remaining")}</span>
                <span className="savingsSummaryValue">{FormatNumber(summary.totalRemaining)}</span>
            </div>
            <div className="savingsSummaryCard">
                <span className="savingsSummaryLabel">{t("savings.summary.completed")}</span>
                <span className="savingsSummaryValue">{summary.completedCount}</span>
            </div>
        </div>

        <div className="savingsToolbar">
            <div className="savingsCount">
                {t("savings.count", { count: summary.count })}
                {summary.completedCount > 0 && <span className="savingsCountBadge completed">
                    {t("savings.completedBadge", { count: summary.completedCount })}
                </span>}
            </div>
        </div>

        {loading && <p className="savingsLoading">{t("shared.loading")}</p>}

        {!loading && data.list.length === 0 && <div className="savingsEmpty">
            <Icon icon="solar:target-bold" width={48} height={48} />
            <h3>{t("savings.empty.title")}</h3>
            <p>{t("savings.empty.description")}</p>
            <button type="button" className="btn-primary" 
                onClick={() => Notify("savings:add:request")}>
                {t("savings.empty.action")}
            </button>
        </div>}

        {!loading && data.list.length > 0 && <div className="savingsGrid">
            {data.list.map((goal: SavingsGoalProgress) => <article className="savingsCard" 
                key={goal.id}>
                <div className="savingsCardHeader">
                    <div className="savingsCardTitleGroup">
                        <h3 className="savingsCardTitle">{goal.name}</h3>
                        <span className={`savingsStatus ${goal.status}`}>
                            {t(`savings.status.${goal.status}`)}
                        </span>
                    </div>
                    <div className="savingsCardActions">
                        <button type="button" className="savingsIconButton" 
                            aria-label={t("savings.detail.button")} 
                            title={t("savings.detail.button")}
                            onClick={() => Notify("savings:detail:request", goal)}>
                            <Icon icon="solar:hand-money-bold" />
                        </button>
                        <button type="button" className="savingsIconButton" 
                            aria-label={t("shared.edit")} title={t("shared.edit")}
                            onClick={() => Notify("savings:update:request", goal)}>
                            <Icon icon="material-symbols:edit-rounded" />
                        </button>
                        <button type="button" className="savingsIconButton danger" 
                            aria-label={t("savings.delete.title")} 
                            title={t("savings.delete.title")}
                            onClick={() => deleteGoal(goal)}>
                            <Icon icon="solar:trash-bin-2-bold" />
                        </button>
                    </div>
                </div>

                <div className="savingsCardAmounts">
                    <span className="savingsCardSaved">{FormatNumber(goal.saved)}</span>
                    <span className="savingsCardTarget">
                        {t("savings.ofAmount", { amount: FormatNumber(goal.targetAmount) })}
                    </span>
                </div>

                <div className="savingsProgress" role="progressbar"
                    aria-valuenow={Math.min(goal.percent, 100)} aria-valuemin={0} 
                    aria-valuemax={100}
                    aria-label={t("savings.progressLabel", { name: goal.name })}>
                    <div className={`savingsProgressBar ${goal.status}`}
                        style={{ width: `${Math.min(Math.max(goal.percent, 0), 100)}%` }} />
                </div>

                <div className="savingsCardMeta">
                    <span>{goal.status === "completed" ? 
                        t("savings.reached") : 
                        t("savings.remaining", { amount: FormatNumber(goal.remaining) })}</span>
                    <span>{t("savings.percentSaved", { percent: goal.percent })}</span>
                </div>
                <div className="savingsCardMeta muted">
                    <span>{goal.targetDate ? 
                        t("savings.targetDate", { 
                            date: dayjs.utc(goal.targetDate).format("DD/MM/YYYY") 
                        }) : 
                        t("savings.noTargetDate")}</span>
                    <span>{t("savings.contributions", { count: goal.contributionCount })}</span>
                </div>
            </article>)}
        </div>}

        <Form />
        <Detail />
    </div>;
};
