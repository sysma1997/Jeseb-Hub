import { useEffect, useState } from "react";
import dayjs from "dayjs";
import dayjsUtc from "dayjs/plugin/utc";
import { Icon } from "@iconify/react";

import { Subscription } from "../../core/subscription/domain/Subscription";
import type { SubscriptionList, SubscriptionViewDto } 
    from "../../core/subscription/domain/Subscription";
import type { SubscriptionRepository } 
    from "../../core/subscription/domain/SubscriptionRepository";
import { SubscriptionApiRepository } 
    from "../../core/subscription/infrastructure/SubscriptionApiRepository";

import { FormatNumber } from "../../core/shared/domain/FormatNumber";
import { Attach, Detach, Notify } from "../../core/shared/domain/Subject";
import { t } from "../../core/shared/infrastructure/i18n";

import { Form } from "./Form";

import "../../styles/subscriptions/list.css";

dayjs.extend(dayjsUtc);

const repository: SubscriptionRepository = new SubscriptionApiRepository();

const emptyList = (): SubscriptionList => ({
    list: [], 
    summary: {
        count: 0, 
        activeCount: 0, 
        pausedCount: 0, 
        overdueCount: 0, 
        upcomingCount: 0, 
        monthlyEstimate: 0, 
        annualEstimate: 0
    }
});

const dueLabel = (days: number): string => {
    if (days < 0) return t("subscriptions.daysOverdue", { count: Math.abs(days) });
    if (days === 0) return t("subscriptions.dueToday");
    if (days === 1) return t("subscriptions.dueTomorrow");

    return t("subscriptions.dueIn", { count: days });
};

export const List = () => {
    const [data, setData] = useState<SubscriptionList>(emptyList());
    const [loading, setLoading] = useState<boolean>(true);
    const [payingId, setPayingId] = useState<string | null>(null);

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
        Attach("subscription:changed", changed);
        return () => Detach("subscription:changed", changed);
    }, []);

    useEffect(() => {
        const add = () => Notify("subscription:add:request");
        Attach("sidebar:add", add);
        return () => Detach("sidebar:add", add);
    }, []);

    const deleteSubscription = (subscription: SubscriptionViewDto) => {
        window.showConfirm(
            t("subscriptions.delete.confirm", { name: subscription.name }), 
            t("subscriptions.delete.title"), 
            async () => {
                try {
                    await repository.delete(subscription.id);
                    window.showAlert(t("subscriptions.delete.response"), 
                        t("subscriptions.delete.title"), () => void load());
                } catch (err: any) {
                    if (err instanceof Error) {
                        console.error(err);
                        window.showAlert(err.message);
                    }
                }
            });
    };

    const toggleActive = async (subscription: SubscriptionViewDto) => {
        const title: string = t(subscription.active ? 
            "subscriptions.pause.title" : "subscriptions.resume.title");
        try {
            const updated = Subscription.FromDto({
                ...subscription, 
                active: !subscription.active
            });
            await repository.update(updated);
            Notify("subscription:changed");
            window.showAlert(t(subscription.active ? 
                "subscriptions.pause.response" : "subscriptions.resume.response"), title);
        } catch (err: any) {
            if (err instanceof Error) {
                console.error(err);
                window.showAlert(err.message);
            }
        }
    };

    const markPaid = (subscription: SubscriptionViewDto) => {
        window.showConfirm(
            t("subscriptions.pay.confirm", { name: subscription.name }),
            t("subscriptions.pay.title"),
            async () => {
                setPayingId(subscription.id);
                try {
                    await repository.markPaid(subscription.id);
                    Notify("subscription:changed");
                    window.showAlert(t("subscriptions.pay.response"),
                        t("subscriptions.pay.title"));
                } catch (err: any) {
                    if (err instanceof Error) {
                        console.error(err);
                        window.showAlert(err.message);
                    }
                } finally {
                    setPayingId(null);
                }
            });
    };

    const summary = data.summary;

    return <div className="subscriptionsPage">
        <div className="subscriptionsHeader">
            <div>
                <h2 className="subscriptionsTitle">{t("subscriptions.title")}</h2>
                <p className="subscriptionsSubtitle">{t("subscriptions.subtitle")}</p>
            </div>
            <button type="button" className="btn-primary" 
                onClick={() => Notify("subscription:add:request")}>
                <Icon icon="material-symbols:add-2-rounded" /> {t("subscriptions.addButton")}
            </button>
        </div>

        <div className="subscriptionsSummary">
            <div className="subscriptionsSummaryCard">
                <span className="subscriptionsSummaryLabel">
                    {t("subscriptions.summary.active")}
                </span>
                <span className="subscriptionsSummaryValue">{summary.activeCount}</span>
                <small>{t("subscriptions.count", { count: summary.count })}</small>
            </div>
            <div className="subscriptionsSummaryCard">
                <span className="subscriptionsSummaryLabel">
                    {t("subscriptions.summary.monthly")}
                </span>
                <span className="subscriptionsSummaryValue">
                    {FormatNumber(summary.monthlyEstimate)}
                </span>
            </div>
            <div className="subscriptionsSummaryCard">
                <span className="subscriptionsSummaryLabel">
                    {t("subscriptions.summary.annual")}
                </span>
                <span className="subscriptionsSummaryValue">
                    {FormatNumber(summary.annualEstimate)}
                </span>
            </div>
            <div className="subscriptionsSummaryCard">
                <span className="subscriptionsSummaryLabel">
                    {t("subscriptions.summary.overdue")}
                </span>
                <span className={`subscriptionsSummaryValue${summary.overdueCount > 0 ? 
                    " is-danger" : ""}`}>{summary.overdueCount}</span>
            </div>
        </div>

        <div className="subscriptionsToolbar">
            <div className="subscriptionsCount">
                {t("subscriptions.count", { count: summary.count })}
                {summary.upcomingCount > 0 && <span className="subscriptionsCountBadge">
                    {t("subscriptions.upcomingBadge", { count: summary.upcomingCount })}
                </span>}
                {summary.pausedCount > 0 && <span className="subscriptionsCountBadge paused">
                    {t("subscriptions.pausedBadge", { count: summary.pausedCount })}
                </span>}
            </div>
        </div>

        {loading && <p className="subscriptionsLoading">{t("shared.loading")}</p>}

        {!loading && data.list.length === 0 && <div className="subscriptionsEmpty">
            <Icon icon="solar:repeat-bold" width={48} height={48} />
            <h3>{t("subscriptions.empty.title")}</h3>
            <p>{t("subscriptions.empty.description")}</p>
            <button type="button" className="btn-primary" 
                onClick={() => Notify("subscription:add:request")}>
                {t("subscriptions.empty.action")}
            </button>
        </div>}

        {!loading && data.list.length > 0 && <div className="subscriptionsGrid">
            {data.list.map((subscription: SubscriptionViewDto) => 
                <article className={`subscriptionsCard${subscription.active ? "" : " is-paused"}`} 
                    key={subscription.id}>
                    <div className="subscriptionsCardHeader">
                        <div className="subscriptionsCardTitleGroup">
                            <h3 className="subscriptionsCardTitle">
                                {subscription.name}
                            </h3>
                            <span className={`subscriptionsStatus ${subscription.status}`}>
                                {t(`subscriptions.status.${subscription.status}`)}
                            </span>
                        </div>
                        <div className="subscriptionsCardActions">
                            <button type="button" className="subscriptionsIconButton" 
                                aria-label={t("shared.edit")} title={t("shared.edit")}
                                onClick={() => Notify("subscription:update:request", subscription)}>
                                <Icon icon="material-symbols:edit-rounded" />
                            </button>
                            <button type="button" className="subscriptionsIconButton" 
                                aria-label={t(subscription.active ? 
                                    "subscriptions.pause.title" : "subscriptions.resume.title")} 
                                title={t(subscription.active ? 
                                    "subscriptions.pause.title" : "subscriptions.resume.title")}
                                onClick={() => void toggleActive(subscription)}>
                                <Icon icon={subscription.active ? 
                                    "solar:pause-bold" : "solar:play-bold"} />
                            </button>
                            <button type="button" className="subscriptionsIconButton danger" 
                                aria-label={t("subscriptions.delete.title")} 
                                title={t("subscriptions.delete.title")}
                                onClick={() => deleteSubscription(subscription)}>
                                <Icon icon="solar:trash-bin-2-bold" />
                            </button>
                        </div>
                    </div>

                    <span className="subscriptionsCategory">{subscription.category}</span>

                    <div className="subscriptionsCardAmounts">
                        <span className="subscriptionsCardAmount">
                            {FormatNumber(subscription.amount)}
                        </span>
                        <span className="subscriptionsCardFrequency">
                            {t(`subscriptions.frequency.${subscription.frequency}`)}
                        </span>
                    </div>

                    <div className="subscriptionsCardMeta">
                        <span>{t("subscriptions.monthlyEquivalent", { 
                            amount: FormatNumber(subscription.monthlyCost) 
                        })}</span>
                        <span>{t("subscriptions.annualEquivalent", { 
                            amount: FormatNumber(subscription.annualCost) 
                        })}</span>
                    </div>

                    <div className="subscriptionsNext">
                        <div>
                            <span className="subscriptionsNextLabel">
                                {t("subscriptions.nextCharge")}
                            </span>
                            <strong>{dayjs.utc(subscription.nextChargeDate)
                                .format("DD/MM/YYYY")}</strong>
                        </div>
                        <span className={`subscriptionsNextDays ${subscription.status}`}>
                            {subscription.active ? dueLabel(subscription.daysUntil) : 
                                t("subscriptions.status.paused")}
                        </span>
                    </div>

                    {subscription.active &&
                        (subscription.status === "overdue" ||
                            subscription.status === "today") &&
                        <button type="button" className="subscriptionsPayButton"
                            disabled={payingId === subscription.id}
                            onClick={() => markPaid(subscription)}>
                            <Icon icon="solar:check-circle-bold" />
                            {t(payingId === subscription.id ?
                                "subscriptions.pay.saving" :
                                "subscriptions.pay.button")}
                        </button>}

                    <div className="subscriptionsCardMeta muted">
                        <span>{subscription.reminderDaysBefore !== undefined && 
                            subscription.reminderDaysBefore !== null ? 
                            t("subscriptions.reminderDays", { 
                                count: subscription.reminderDaysBefore 
                            }) : 
                            t("subscriptions.noReminder")}</span>
                        {subscription.notes && <span className="subscriptionsNotes">
                            {subscription.notes}
                        </span>}
                    </div>
                </article>)}
        </div>}

        <Form />
    </div>;
};
