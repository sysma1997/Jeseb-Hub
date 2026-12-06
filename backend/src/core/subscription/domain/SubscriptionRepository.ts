import { Subscription } from "./Subscription";

export interface SubscriptionRepository {
    add(subscription: Subscription): Promise<void>;
    update(subscription: Subscription): Promise<void>;
    delete(idUser: string, id: string): Promise<void>;

    get(idUser: string, id: string): Promise<Subscription>;
    getList(idUser: string): Promise<Subscription[]>;

    // candidatos activos con recordatorio dentro de la ventana indicada,
    // de todos los usuarios. El servicio comprueba preferencias y canales.
    getDueReminderCandidates(from: Date, until: Date): Promise<Subscription[]>;
}
