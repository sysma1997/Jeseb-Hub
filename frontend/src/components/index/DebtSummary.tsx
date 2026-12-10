import { useEffect, useState } from "react";
import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";
import { Icon } from "@iconify/react";

import { Debt } from "../../core/debt/domain/Debt";
import type { DebtSummary as DebtSummaryDto } from "../../core/debt/domain/DebtSummary";
import type { DebtRepository } from "../../core/debt/domain/DebtRepository";
import { DebtApiRepository } from "../../core/debt/infrastructure/DebtApiRepository";

import { FormatNumber } from "../../core/shared/domain/FormatNumber";
import { t, getLocale } from "../../core/shared/infrastructure/i18n";

import "../../styles/index/_debt.css";

dayjs.extend(dayjsUtc);

const repository: DebtRepository = new DebtApiRepository();

const statusLabel = (debt: Debt): string => {
    if (debt.status === "paid") return t("debt.statusPaid");
    if (debt.status === "overdue") return t("debt.statusOverdue");

    return t("debt.statusPending");
};

const dueValue = (debt: Debt): number => debt.dueDate ?
    dayjs.utc(debt.dueDate).startOf("day").valueOf() : Number.POSITIVE_INFINITY;

const highlight = (debts: Debt[]): Debt[] => debts
    .filter(debt => debt.status !== "paid")
    .sort((left, right) => {
        if (left.status === "overdue" && right.status !== "overdue") return -1;
        if (right.status === "overdue" && left.status !== "overdue") return 1;

        const leftDue = dueValue(left);
        const rightDue = dueValue(right);
        if (leftDue !== rightDue) return leftDue - rightDue;

        return right.pendingAmount - left.pendingAmount;
    })
    .slice(0, 3);

export const DebtSummary = () => {
    const [summary, setSummary] = useState<DebtSummaryDto | undefined>(undefined);
    const [debts, setDebts] = useState<Debt[]>([]);
    const [failed, setFailed] = useState<boolean>(false);

    useEffect(() => {
        Promise.all([repository.getSummary(), repository.getList(30)])
            .then(([summaryResult, pagination]) => {
                setSummary(summaryResult);
                setDebts(pagination.list);
            })
            .catch((err: any) => {
                if (err instanceof Error) console.error(err);
                setFailed(true);
            });
    }, []);

    if (failed) return null;

    const debtsLink = `/${getLocale()}/debts`;

    if (!summary) return <section className="debtDashboard is-loading">
        <p>{t("shared.loading")}</p>
    </section>;

    const highlighted: Debt[] = highlight(debts);
    const netClass = summary.net < 0 ? "negative" : "positive";

    return <section className="debtDashboard" aria-labelledby="debtDashboardTitle">
        <div className="debtDashboardHeader">
            <h3 id="debtDashboardTitle" className="debtDashboardTitle">
                <span className="debtDashboardIcon">
                    <Icon icon="solar:wallet-money-bold" width={18} height={18} />
                </span>
                {t("debt.dashboard.title")}
            </h3>
            <a className="debtDashboardLink" href={debtsLink}>
                {t("debt.dashboard.viewAll")}
            </a>
        </div>

        {summary.totalCount === 0 ? <div className="debtDashboardEmpty">
            <p>{t("debt.dashboard.empty")}</p>
            <a className="btn-primary" href={debtsLink}>
                {t("debt.dashboard.create")}
            </a>
        </div> : <>
            <div className="debtDashboardStats">
                <div>
                    <span className="debtDashboardLabel">
                        {t("debt.summary.receivable")}
                    </span>
                    <strong className="receivable">{FormatNumber(summary.receivable)}</strong>
                </div>
                <div>
                    <span className="debtDashboardLabel">
                        {t("debt.summary.payable")}
                    </span>
                    <strong className="payable">{FormatNumber(summary.payable)}</strong>
                </div>
                <div>
                    <span className="debtDashboardLabel">
                        {t("debt.summary.net")}
                    </span>
                    <strong className={`net ${netClass}`}>
                        {FormatNumber(summary.net)}
                    </strong>
                    <small>{t(`debt.summary.net${netClass === "negative" ?
                        "Negative" : "Positive"}`)}</small>
                </div>
            </div>

            {(summary.overdueReceivable > 0 || summary.overduePayable > 0) &&
                <div className="debtDashboardBadges">
                    {summary.overdueReceivable > 0 &&
                        <span className="debtDashboardBadge overdue">
                            {t("debt.dashboard.overdueReceivable", {
                                amount: FormatNumber(summary.overdueReceivable)
                            })}
                        </span>}
                    {summary.overduePayable > 0 &&
                        <span className="debtDashboardBadge overdue">
                            {t("debt.dashboard.overduePayable", {
                                amount: FormatNumber(summary.overduePayable)
                            })}
                        </span>}
                </div>}

            {highlighted.length > 0 && <ul className="debtDashboardList">
                {highlighted.map(debt => <li key={debt.id}>
                    <div className="debtDashboardItemHeader">
                        <span className="debtDashboardPerson">{debt.person}</span>
                        <span className={`debtDashboardStatus ${debt.status}`}>
                            {statusLabel(debt)}
                        </span>
                    </div>
                    <div className="debtDashboardItemMeta">
                        <span>{debt.dueDate ?
                            dayjs.utc(debt.dueDate).format("DD/MM/YYYY") :
                            t("debt.detail.noDueDate")}</span>
                        <strong>{FormatNumber(debt.pendingAmount)}</strong>
                    </div>
                </li>)}
            </ul>}
        </>}
    </section>;
};
