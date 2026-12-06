import { useEffect, useState } from "react";
import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";
import { Icon } from "@iconify/react";

import { Budget } from "../../core/budget/domain/Budget";
import type { BudgetList, BudgetProgress } from "../../core/budget/domain/Budget";
import type { BudgetRepository } from "../../core/budget/domain/BudgetRepository";
import { BudgetApiRepository } from "../../core/budget/infrastructure/BudgetApiRepository";

import { FormatNumber } from "../../core/shared/domain/FormatNumber";
import { Attach, Detach, Notify } from "../../core/shared/domain/Subject";
import { t } from "../../core/shared/infrastructure/i18n";

import { Form } from "./Form";

import "../../styles/budgets/list.css";

dayjs.extend(dayjsUtc);

const repository: BudgetRepository = new BudgetApiRepository();

// la campana enlaza a /budgets?period=YYYY-MM para abrir el mes del aviso
const initialPeriod = (): string => {
    if (typeof window === "undefined") return Budget.CurrentPeriod();

    const value = new URLSearchParams(window.location.search).get("period");
    return value && Budget.IsValidPeriod(value) ? value : Budget.CurrentPeriod();
};

const emptyList = (period: string): BudgetList => ({
    list: [], 
    summary: {
        period, 
        totalAmount: 0, 
        totalSpent: 0, 
        totalRemaining: 0, 
        unbudgetedSpent: 0, 
        count: 0, 
        nearCount: 0, 
        exceededCount: 0
    }
});

export const List = () => {
    const [period, setPeriod] = useState<string>(initialPeriod);
    const [data, setData] = useState<BudgetList>(emptyList(initialPeriod()));
    const [loading, setLoading] = useState<boolean>(true);

    const load = async (value: string = period) => {
        setLoading(true);
        try {
            const result = await repository.getList(value);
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
        void load(period);
    }, [period]);

    useEffect(() => {
        const changed = () => void load(period);
        Attach("budget:changed", changed);
        return () => Detach("budget:changed", changed);
    }, [period]);

    useEffect(() => {
        const add = () => Notify("budget:add:request");
        Attach("sidebar:add", add);
        return () => Detach("sidebar:add", add);
    }, []);

    const moveMonth = (amount: number) => {
        setPeriod(dayjs.utc(`${period}-01`).add(amount, "month").format("YYYY-MM"));
    };

    const copyPrevious = () => {
        const previous: string = dayjs.utc(`${period}-01`)
            .subtract(1, "month").format("YYYY-MM");

        window.showConfirm(
            t("budget.copyConfirm", { from: previous, to: period }), 
            t("budget.copyTitle"), 
            async () => {
                try {
                    const result = await repository.copy(previous, period);
                    window.showAlert(result.message ?? t("budget.copyResponse", {
                        count: result.count
                    }), t("budget.copyTitle"), () => void load(period));
                } catch (err: any) {
                    if (err instanceof Error) {
                        console.error(err);
                        window.showAlert(err.message);
                    }
                }
            });
    };

    const deleteBudget = (budget: BudgetProgress) => {
        window.showConfirm(
            t("budget.delete.confirm", { category: budget.category, period: budget.period }), 
            t("budget.delete.title"), 
            async () => {
                try {
                    await repository.delete(budget.id);
                    window.showAlert(t("budget.delete.response"), t("budget.delete.title"), 
                        () => void load(period));
                } catch (err: any) {
                    if (err instanceof Error) {
                        console.error(err);
                        window.showAlert(err.message);
                    }
                }
            });
    };

    const summary = data.summary;

    return <div className="budgetsPage">
        <div className="budgetsHeader">
            <div>
                <h2 className="budgetsTitle">{t("budget.title")}</h2>
                <p className="budgetsSubtitle">{t("budget.subtitle")}</p>
            </div>
            <div className="budgetsMonthNav">
                <button type="button" className="btn-outline budgetsMonthButton"
                    aria-label={t("budget.previousMonth")} onClick={() => moveMonth(-1)}>
                    <Icon icon="solar:alt-arrow-left-bold" />
                </button>
                <input className="input budgetsMonthInput" type="month"
                    value={period} onChange={e => e.target.value && setPeriod(e.target.value)} />
                <button type="button" className="btn-outline budgetsMonthButton"
                    aria-label={t("budget.nextMonth")} onClick={() => moveMonth(1)}>
                    <Icon icon="solar:alt-arrow-right-bold" />
                </button>
            </div>
        </div>

        <div className="budgetsSummary">
            <div className="budgetsSummaryCard">
                <span className="budgetsSummaryLabel">{t("budget.summary.budgeted")}</span>
                <span className="budgetsSummaryValue">{FormatNumber(summary.totalAmount)}</span>
            </div>
            <div className="budgetsSummaryCard">
                <span className="budgetsSummaryLabel">{t("budget.summary.spent")}</span>
                <span className="budgetsSummaryValue">{FormatNumber(summary.totalSpent)}</span>
            </div>
            <div className={`budgetsSummaryCard${summary.totalRemaining < 0 ? " is-negative" : ""}`}>
                <span className="budgetsSummaryLabel">
                    {summary.totalRemaining < 0 ? t("budget.summary.over") : t("budget.summary.remaining")}
                </span>
                <span className="budgetsSummaryValue">
                    {FormatNumber(Math.abs(summary.totalRemaining))}
                </span>
            </div>
            <div className="budgetsSummaryCard">
                <span className="budgetsSummaryLabel">{t("budget.summary.unbudgeted")}</span>
                <span className="budgetsSummaryValue">{FormatNumber(summary.unbudgetedSpent)}</span>
            </div>
        </div>

        <div className="budgetsToolbar">
            <div className="budgetsCount">
                {t("budget.summary.count", { count: summary.count })}
                {summary.nearCount > 0 && <span className="budgetsCountBadge near">
                    {t("budget.summary.nearCount", { count: summary.nearCount })}
                </span>}
                {summary.exceededCount > 0 && <span className="budgetsCountBadge exceeded">
                    {t("budget.summary.exceededCount", { count: summary.exceededCount })}
                </span>}
            </div>
            <div className="budgetsActions">
                <button type="button" className="btn-outline" onClick={copyPrevious}>
                    <Icon icon="solar:copy-bold" /> {t("budget.copyPrevious")}
                </button>
                <button type="button" className="btn-primary" onClick={() => Notify("budget:add:request")}>
                    <Icon icon="material-symbols:add-2-rounded" /> {t("budget.addButton")}
                </button>
            </div>
        </div>

        {loading && <p className="budgetsLoading">{t("shared.loading")}</p>}

        {!loading && data.list.length === 0 && <div className="budgetsEmpty">
            <Icon icon="solar:bill-list-bold" width={48} height={48} />
            <h3>{t("budget.empty.title")}</h3>
            <p>{t("budget.empty.description")}</p>
            <button type="button" className="btn-primary" onClick={() => Notify("budget:add:request")}>
                {t("budget.empty.action")}
            </button>
        </div>}

        {!loading && data.list.length > 0 && <div className="budgetsGrid">
            {data.list.map((budget: BudgetProgress) => <article className="budgetCard" key={budget.id}>
                <div className="budgetCardHeader">
                    <div className="budgetCardTitleGroup">
                        <h3 className="budgetCardTitle">{budget.category}</h3>
                        <span className={`budgetStatus ${budget.status}`}>
                            {t(`budget.status.${budget.status}`)}
                        </span>
                    </div>
                    <div className="budgetCardActions">
                        <button type="button" className="budgetIconButton" 
                            aria-label={t("shared.edit")} title={t("shared.edit")}
                            onClick={() => Notify("budget:update:request", budget)}>
                            <Icon icon="material-symbols:edit-rounded" />
                        </button>
                        <button type="button" className="budgetIconButton danger" 
                            aria-label={t("budget.delete.title")} title={t("budget.delete.title")}
                            onClick={() => deleteBudget(budget)}>
                            <Icon icon="solar:trash-bin-2-bold" />
                        </button>
                    </div>
                </div>

                <div className="budgetCardAmounts">
                    <span className="budgetCardSpent">{FormatNumber(budget.spent)}</span>
                    <span className="budgetCardLimit">{t("budget.ofAmount", {
                        amount: FormatNumber(budget.amount)
                    })}</span>
                </div>

                <div className="budgetProgress" role="progressbar"
                    aria-valuenow={Math.min(budget.percent, 100)} aria-valuemin={0} aria-valuemax={100}
                    aria-label={t("budget.progressLabel", { category: budget.category })}>
                    <div className={`budgetProgressBar ${budget.status}`}
                        style={{ width: `${Math.min(Math.max(budget.percent, 0), 100)}%` }} />
                </div>

                <div className="budgetCardMeta">
                    <span>{budget.remaining >= 0 ? 
                        t("budget.remaining", { amount: FormatNumber(budget.remaining) }) : 
                        t("budget.overBy", { amount: FormatNumber(Math.abs(budget.remaining)) })}</span>
                    <span>{t("budget.alertAt", { percent: budget.alertPercent })}</span>
                </div>
                <div className="budgetCardMeta muted">
                    <span>{t("budget.transactions", { count: budget.transactionCount })}</span>
                    <span>{t("budget.percentUsed", { percent: budget.percent })}</span>
                </div>
            </article>)}
        </div>}

        <Form />
    </div>;
};
