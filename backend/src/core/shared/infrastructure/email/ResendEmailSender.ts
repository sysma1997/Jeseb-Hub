import { Resend } from "resend";

import type { EmailSender } from "../../domain/EmailSender";

const DEFAULT_FROM: string = "no-reply@jeseb.com";

export class ResendEmailSender implements EmailSender {
    private readonly client: Resend | undefined;
    private readonly from: string;

    constructor(apiKey: string | undefined = process.env.RESEND_API_KEY, 
        from: string = DEFAULT_FROM) {
        // sin API key el canal queda deshabilitado; la app sigue funcionando y
        // las notificaciones in-app no dependen del correo
        this.client = (apiKey) ? new Resend(apiKey) : undefined;
        this.from = from;
    }

    get enabled(): boolean {
        return this.client !== undefined;
    }

    async send(to: string, subject: string, html: string): Promise<void> {
        if (!this.client) 
            throw new Error("Email delivery is not configured.");

        const { error } = await this.client.emails.send({
            from: this.from, 
            to: [to], 
            subject, 
            html
        });
        if (error) throw new Error("The email could not be sent.");
    }
}
