import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";

import { Budget } from "../../core/budget/domain/Budget";
import type { BudgetList, BudgetProgress } from "../../core/budget/domain/Budget";
import type { BudgetRepository } from "../../core/budget/domain/BudgetRepository";
import { BudgetApiRepository } from "../../core/budget/infrastructure/BudgetApiRepository";

import { FormatNumber } from "../../core/shared/domain/FormatNumber";
import { t, getLocale } from "../../core/shared/infrastructure/i18n";

import "../../styles/index/_budget.css";

const repository: BudgetRepository = new BudgetApiRepository();

export const BudgetSummary = () => {
    const [data, setData] = useState<BudgetList | undefined>(undefined);
    const [failed, setFailed] = useState<boolean>(false);

    useEffect(() => {
        repository.getList(Budget.CurrentPeriod())
            .then(result => setData(result))
            .catch((err: any) => {
                if (err instanceof Error) console.error(err);
                setFailed(true);
            });
    }, []);

    if (failed) return null;

    const budgetsLink = `/${getLocale()}/budgets`;

    if (!data) return <section className="budgetDashboard is-loading">
        <p>{t("shared.loading")}</p>
    </section>;

    const summary = data.summary;
    const highlighted: BudgetProgress[] = [...data.list]
        .sort((left, right) => right.percent - left.percent)
        .slice(0, 3);

    return <section className="budgetDashboard" aria-labelledby="budgetDashboardTitle">
        <div className="budgetDashboardHeader">
            <h3 id="budgetDashboardTitle" className="budgetDashboardTitle">
                <span className="budgetDashboardIcon">
                    <Icon icon="solar:bill-list-bold" width={18} height={18} />
                </span>
                {t("budget.dashboard.title")}
            </h3>
            <a className="budgetDashboardLink" href={budgetsLink}>
                {t("budget.dashboard.viewAll")}
            </a>
        </div>

        {data.list.length === 0 ? <div className="budgetDashboardEmpty">
            <p>{t("budget.dashboard.empty")}</p>
            <a className="btn-primary" href={budgetsLink}>{t("budget.dashboard.create")}</a>
        </div> : <>
            <div className="budgetDashboardStats">
                <div>
                    <span className="budgetDashboardLabel">{t("budget.dashboard.spent")}</span>
                    <strong>{FormatNumber(summary.totalSpent)}</strong>
                    <small>{t("budget.ofAmount", { amount: FormatNumber(summary.totalAmount) })}</small>
                </div>
                <div>
                    <span className="budgetDashboardLabel">{t("budget.dashboard.available")}</span>
                    <strong className={summary.totalRemaining < 0 ? "is-negative" : ""}>
                        {FormatNumber(Math.abs(summary.totalRemaining))}
                    </strong>
                    <small>{summary.totalRemaining < 0 ? 
                        t("budget.summary.over") : t("budget.summary.remaining")}</small>
                </div>
                <div>
                    <span className="budgetDashboardLabel">{t("budget.title")}</span>
                    <strong>{summary.count}</strong>
                </div>
            </div>

            {(summary.nearCount > 0 || summary.exceededCount > 0) && <div className="budgetDashboardBadges">
                {summary.nearCount > 0 && <span className="budgetDashboardBadge near">
                    {t("budget.dashboard.near", { count: summary.nearCount })}
                </span>}
                {summary.exceededCount > 0 && <span className="budgetDashboardBadge exceeded">
                    {t("budget.dashboard.exceeded", { count: summary.exceededCount })}
                </span>}
            </div>}

            <ul className="budgetDashboardList">
                {highlighted.map(budget => <li key={budget.id}>
                    <div className="budgetDashboardItemHeader">
                        <span className="budgetDashboardCategory">{budget.category}</span>
                        <span className={`budgetDashboardStatus ${budget.status}`}>
                            {t(`budget.status.${budget.status}`)}
                        </span>
                    </div>
                    <div className="budgetDashboardProgress" role="progressbar"
                        aria-valuenow={Math.min(budget.percent, 100)} aria-valuemin={0} aria-valuemax={100}
                        aria-label={t("budget.progressLabel", { category: budget.category })}>
                        <div className={`budgetDashboardProgressBar ${budget.status}`}
                            style={{ width: `${Math.min(Math.max(budget.percent, 0), 100)}%` }} />
                    </div>
                    <span className="budgetDashboardAmount">
                        {FormatNumber(budget.spent)} {t("budget.ofAmount", { amount: FormatNumber(budget.amount) })}
                    </span>
                </li>)}
            </ul>
        </>}
    </section>;
};
