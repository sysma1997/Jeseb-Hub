// Puerto para enviar correos transaccionales. Permite sustituir Resend por
// otro proveedor sin acoplar los casos de uso a una libreria concreta.
export interface EmailSender {
    readonly enabled: boolean;
    send(to: string, subject: string, html: string): Promise<void>;
}
