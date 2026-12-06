import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";

import type { SavingsGoalProgress, SavingsList } from "../../core/savings/domain/SavingsGoal";
import type { SavingsRepository } from "../../core/savings/domain/SavingsRepository";
import { SavingsApiRepository } from "../../core/savings/infrastructure/SavingsApiRepository";

import { FormatNumber } from "../../core/shared/domain/FormatNumber";
import { t, getLocale } from "../../core/shared/infrastructure/i18n";

import "../../styles/index/_savings.css";

const repository: SavingsRepository = new SavingsApiRepository();

export const SavingsSummary = () => {
    const [data, setData] = useState<SavingsList | undefined>(undefined);
    const [failed, setFailed] = useState<boolean>(false);

    useEffect(() => {
        repository.getList()
            .then(result => setData(result))
            .catch((err: any) => {
                if (err instanceof Error) console.error(err);
                setFailed(true);
            });
    }, []);

    if (failed) return null;

    const savingsLink = `/${getLocale()}/savings`;

    if (!data) return <section className="savingsDashboard is-loading">
        <p>{t("shared.loading")}</p>
    </section>;

    const summary = data.summary;
    const highlighted: SavingsGoalProgress[] = [...data.list]
        .sort((left, right) => right.percent - left.percent)
        .slice(0, 3);

    return <section className="savingsDashboard" aria-labelledby="savingsDashboardTitle">
        <div className="savingsDashboardHeader">
            <h3 id="savingsDashboardTitle" className="savingsDashboardTitle">
                <span className="savingsDashboardIcon">
                    <Icon icon="solar:target-bold" width={18} height={18} />
                </span>
                {t("savings.title")}
            </h3>
            <a className="savingsDashboardLink" href={savingsLink}>
                {t("savings.dashboard.viewAll")}
            </a>
        </div>

        {data.list.length === 0 ? <div className="savingsDashboardEmpty">
            <p>{t("savings.dashboard.empty")}</p>
            <a className="btn-primary" href={savingsLink}>{t("savings.dashboard.create")}</a>
        </div> : <>
            <div className="savingsDashboardStats">
                <div>
                    <span className="savingsDashboardLabel">{t("savings.dashboard.saved")}</span>
                    <strong>{FormatNumber(summary.totalSaved)}</strong>
                    <small>{t("savings.ofAmount", { amount: FormatNumber(summary.totalTarget) })}</small>
                </div>
                <div>
                    <span className="savingsDashboardLabel">{t("savings.dashboard.remaining")}</span>
                    <strong>{FormatNumber(summary.totalRemaining)}</strong>
                    <small>{t("savings.dashboard.active", { count: summary.activeCount })}</small>
                </div>
                <div>
                    <span className="savingsDashboardLabel">{t("savings.dashboard.goals")}</span>
                    <strong>{summary.count}</strong>
                    <small>{t("savings.dashboard.completed", { count: summary.completedCount })}</small>
                </div>
            </div>

            {summary.completedCount > 0 && <div className="savingsDashboardBadges">
                <span className="savingsDashboardBadge completed">
                    {t("savings.dashboard.completed", { count: summary.completedCount })}
                </span>
            </div>}

            <ul className="savingsDashboardList">
                {highlighted.map(goal => <li key={goal.id}>
                    <div className="savingsDashboardItemHeader">
                        <span className="savingsDashboardName">{goal.name}</span>
                        <span className={`savingsDashboardStatus ${goal.status}`}>
                            {t(`savings.status.${goal.status}`)}
                        </span>
                    </div>
                    <div className="savingsDashboardProgress" role="progressbar"
                        aria-valuenow={Math.min(goal.percent, 100)} aria-valuemin={0} aria-valuemax={100}
                        aria-label={t("savings.progressLabel", { name: goal.name })}>
                        <div className={`savingsDashboardProgressBar ${goal.status}`}
                            style={{ width: `${Math.min(Math.max(goal.percent, 0), 100)}%` }} />
                    </div>
                    <span className="savingsDashboardAmount">
                        {FormatNumber(goal.saved)} {t("savings.ofAmount", { amount: FormatNumber(goal.targetAmount) })}
                        {" · "}{t("savings.percentSaved", { percent: goal.percent })}
                    </span>
                </li>)}
            </ul>
        </>}
    </section>;
};
