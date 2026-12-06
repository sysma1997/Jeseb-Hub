import { useEffect, useState } from "react";
import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";
import { Icon } from "@iconify/react";

import type { SubscriptionList, SubscriptionViewDto } 
    from "../../core/subscription/domain/Subscription";
import type { SubscriptionRepository } 
    from "../../core/subscription/domain/SubscriptionRepository";
import { SubscriptionApiRepository } 
    from "../../core/subscription/infrastructure/SubscriptionApiRepository";

import { FormatNumber } from "../../core/shared/domain/FormatNumber";
import { t, getLocale } from "../../core/shared/infrastructure/i18n";

import "../../styles/index/_subscription.css";

dayjs.extend(dayjsUtc);

const repository: SubscriptionRepository = new SubscriptionApiRepository();

const dueLabel = (days: number): string => {
    if (days < 0) return t("subscriptions.daysOverdue", { count: Math.abs(days) });
    if (days === 0) return t("subscriptions.dueToday");
    if (days === 1) return t("subscriptions.dueTomorrow");

    return t("subscriptions.dueIn", { count: days });
};

export const SubscriptionSummary = () => {
    const [data, setData] = useState<SubscriptionList | undefined>(undefined);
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

    const subscriptionsLink = `/${getLocale()}/subscriptions`;

    if (!data) return <section className="subscriptionDashboard is-loading">
        <p>{t("shared.loading")}</p>
    </section>;

    const summary = data.summary;
    const active: SubscriptionViewDto[] = data.list
        .filter(item => item.active)
        .sort((left, right) => left.daysUntil - right.daysUntil);
    const highlighted: SubscriptionViewDto[] = active.slice(0, 3);

    return <section className="subscriptionDashboard" 
        aria-labelledby="subscriptionDashboardTitle">
        <div className="subscriptionDashboardHeader">
            <h3 id="subscriptionDashboardTitle" className="subscriptionDashboardTitle">
                <span className="subscriptionDashboardIcon">
                    <Icon icon="solar:repeat-bold" width={18} height={18} />
                </span>
                {t("subscriptions.title")}
            </h3>
            <a className="subscriptionDashboardLink" href={subscriptionsLink}>
                {t("subscriptions.dashboard.viewAll")}
            </a>
        </div>

        {active.length === 0 ? <div className="subscriptionDashboardEmpty">
            <p>{t("subscriptions.dashboard.empty")}</p>
            <a className="btn-primary" href={subscriptionsLink}>
                {t("subscriptions.dashboard.create")}
            </a>
        </div> : <>
            <div className="subscriptionDashboardStats">
                <div>
                    <span className="subscriptionDashboardLabel">
                        {t("subscriptions.summary.monthly")}
                    </span>
                    <strong>{FormatNumber(summary.monthlyEstimate)}</strong>
                    <small>{t("subscriptions.dashboard.active", { 
                        count: summary.activeCount 
                    })}</small>
                </div>
                <div>
                    <span className="subscriptionDashboardLabel">
                        {t("subscriptions.summary.annual")}
                    </span>
                    <strong>{FormatNumber(summary.annualEstimate)}</strong>
                </div>
                <div>
                    <span className="subscriptionDashboardLabel">
                        {t("subscriptions.dashboard.next")}
                    </span>
                    <strong>{highlighted[0] ? 
                        dayjs.utc(highlighted[0].nextChargeDate).format("DD/MM") : 
                        "—"}</strong>
                    <small>{highlighted[0] ? highlighted[0].name : ""}</small>
                </div>
            </div>

            {(summary.overdueCount > 0 || summary.pausedCount > 0) && 
                <div className="subscriptionDashboardBadges">
                    {summary.overdueCount > 0 && 
                        <span className="subscriptionDashboardBadge overdue">
                            {t("subscriptions.dashboard.overdue", { 
                                count: summary.overdueCount 
                            })}
                        </span>}
                    {summary.pausedCount > 0 && 
                        <span className="subscriptionDashboardBadge paused">
                            {t("subscriptions.dashboard.paused", { 
                                count: summary.pausedCount 
                            })}
                        </span>}
                </div>}

            <ul className="subscriptionDashboardList">
                {highlighted.map(item => <li key={item.id}>
                    <div className="subscriptionDashboardItemHeader">
                        <span className="subscriptionDashboardName">{item.name}</span>
                        <span className={`subscriptionDashboardStatus ${item.status}`}>
                            {t(`subscriptions.status.${item.status}`)}
                        </span>
                    </div>
                    <div className="subscriptionDashboardItemMeta">
                        <span>{dayjs.utc(item.nextChargeDate).format("DD/MM/YYYY")}</span>
                        <span>{dueLabel(item.daysUntil)}</span>
                        <strong>{FormatNumber(item.amount)}</strong>
                    </div>
                </li>)}
            </ul>
        </>}
    </section>;
};
