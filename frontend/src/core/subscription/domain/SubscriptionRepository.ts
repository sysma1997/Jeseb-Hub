import { Subscription } from "./Subscription";
import type { SubscriptionList } from "./Subscription";

export interface SubscriptionRepository {
    add(subscription: Subscription): Promise<void>;
    update(subscription: Subscription): Promise<void>;
    markPaid(id: string): Promise<void>;
    delete(id: string): Promise<void>;

    get(id: string): Promise<Subscription>;
    getList(): Promise<SubscriptionList>;
}
