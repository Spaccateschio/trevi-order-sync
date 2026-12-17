import { z } from "zod";

export const customerLinkState = z.enum(["in_attesa", "in_attesa_amministratore", "approvata", "confermata", "rifiutata", "annullata"]);
const itemSchema = z.object({
  id: z.string(), recordId: z.string(), name: z.string(), vat: z.string().nullable(), state: customerLinkState,
  reason: z.string().nullable(), canApprove: z.boolean(), recipient: z.boolean(), buyerCompanyId: z.string().nullable().default(null),
});
const requestSchema = z.object({
  id: z.string(), supplierName: z.string(), ownerEmail: z.string(), expiresAt: z.string(),
  emailState: z.enum(["non_inviata", "prenotata", "inviata", "fallita", "sconosciuta"]), items: z.array(itemSchema),
});
export type CustomerLinkItem = z.infer<typeof itemSchema>;
export type CustomerLinkRequest = z.infer<typeof requestSchema>;
export const parseCustomerLinkRequests = (data: unknown): CustomerLinkRequest[] => z.array(requestSchema).parse(data);
/** Solo la conferma finale apre l'azienda: le approvazioni intermedie lasciano la Dashboard dov'è. */
export function customerLinkCompanyToActivate(requests: CustomerLinkRequest[], itemId: string, state: CustomerLinkItem["state"]): string | null {
  if (state !== "confermata") return null;
  return requests.flatMap((request) => request.items).find((item) => item.id === itemId)?.buyerCompanyId ?? null;
}
export const CUSTOMER_LINK_LABELS: Record<CustomerLinkItem["state"], string> = {
  in_attesa: "In attesa del cliente", in_attesa_amministratore: "In attesa di conferma",
  approvata: "Approvata · il cliente deve completare", confermata: "Confermata", rifiutata: "Rifiutata", annullata: "Annullata",
};
/** L'email scelta dal fornitore conferma da sola e diventa amministratore; il titolare può ancora approvare le richieste rimaste in attesa. */
export function canDecideCustomerLink(item: CustomerLinkItem, asAdmin: boolean): boolean {
  return asAdmin ? item.canApprove && item.state === "in_attesa_amministratore"
    : item.recipient && (item.state === "in_attesa" || item.state === "in_attesa_amministratore" || item.state === "approvata");
}
export function customerLinkRefusalError(reason: string): string | null {
  return reason.trim().length < 1 || reason.trim().length > 500 ? "Scrivi il motivo del rifiuto (massimo 500 caratteri)" : null;
}
export const CUSTOMER_LINK_EMAIL_LABELS: Record<CustomerLinkRequest["emailState"], string> = {
  non_inviata: "Email non inviata", prenotata: "Invio email in corso o esito da verificare", inviata: "Email affidata al servizio di invio",
  fallita: "Email non inviata: la richiesta resta nella Dashboard", sconosciuta: "Esito email da verificare: la richiesta resta nella Dashboard",
};
