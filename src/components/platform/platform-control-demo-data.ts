/** Dati finti delle anteprime «Pannello» e «Registro»: nessuna lettura e nessuna scrittura. */
import type { AuditEvent, AuditNames } from "@/lib/platform-audit-labels";

export type DemoTaskKey = "vendita" | "assistenza" | "sincronizzazione" | "avvisi";
export type DemoTask = { key: DemoTaskKey; label: string; count: number; detail: string };

/** Solo le voci con qualcosa da fare: elenco vuoto = «Tutto in ordine». */
export function pendingTasks(tasks: DemoTask[]): DemoTask[] {
  return tasks.filter((task) => task.count > 0);
}

export const DEMO_STATS = { companies: 21, activeCompanies: 18, users: 64, ordersToday: 6, ordersMonth: 212 };

export const DEMO_TASKS: DemoTask[] = [
  { key: "vendita", label: "Richieste di vendita in attesa", count: 2, detail: "La più vecchia aspetta da 2 giorni" },
  { key: "assistenza", label: "Richieste di assistenza aperte", count: 2, detail: "1 senza risposta da ieri" },
  { key: "sincronizzazione", label: "Problemi di sincronizzazione", count: 3, detail: "1 invio Danea fallito, 2 prodotti saltati" },
  { key: "avvisi", label: "Avvisi da gestire", count: 3, detail: "2 nuove aziende, 1 accesso Danea rifiutato" },
];

export const DEMO_SYNC = {
  failedRuns: [{ id: "r1", company: "Frutta Sud Srl", at: "2026-12-08T18:40:00Z", error: "File ricevuto incompleto: importazione interrotta." }],
  issues: [
    { id: "i1", company: "Ortofrutta Bianchi", productCode: "0412", field: "U.M.", reason: "Unità di misura non riconosciuta: prodotto saltato." },
    { id: "i2", company: "Ortofrutta Bianchi", productCode: "0977", field: "Prezzo", reason: "Prezzo non numerico: valore ignorato." },
  ],
  authFailures: [{ id: "f1", username: "postazione-magazzino", reason: "Password non valida", at: "2026-12-08T18:38:00Z" }],
};

export const DEMO_ALERTS = [
  { id: "a1", title: "Nuova azienda registrata", body: "Bar Centrale Srl si è registrata.", at: "2026-12-09T05:30:00Z" },
  { id: "a2", title: "Nuova azienda registrata", body: "Trattoria Roma si è registrata.", at: "2026-12-08T20:10:00Z" },
  { id: "a3", title: "Accesso Danea rifiutato", body: "Postazione «postazione-magazzino»: password non valida.", at: "2026-12-08T18:38:00Z" },
];

/** Solo ora, azienda che compra e fornitore: niente importi né prodotti. */
export const DEMO_ORDERS = [
  { id: "o1", at: "2026-12-09T05:12:00Z", buyer: "Bar Centrale Srl", supplier: "Ortofrutta Bianchi" },
  { id: "o2", at: "2026-12-09T05:40:00Z", buyer: "Trattoria Roma", supplier: "Frutta Sud Srl" },
  { id: "o3", at: "2026-12-09T06:05:00Z", buyer: "Bar Aurora", supplier: "Ortofrutta Bianchi" },
  { id: "o4", at: "2026-12-09T06:48:00Z", buyer: "Hotel Belvedere", supplier: "Verdi Srl" },
  { id: "o5", at: "2026-12-09T07:20:00Z", buyer: "Bar Centrale Srl", supplier: "Verdi Srl" },
  { id: "o6", at: "2026-12-09T08:02:00Z", buyer: "Pizzeria Due Torri", supplier: "Frutta Sud Srl" },
];

export type DemoAuditRow = AuditEvent & { id: string; createdAt: string; names: AuditNames };

const marco = "Marco Rossi";
export const DEMO_AUDIT: DemoAuditRow[] = [
  { id: "e1", createdAt: "2026-12-09T07:41:00Z", section: "aziende", action: "sell_request.approved", details: { request_id: "x", company_id: "x", reason: null }, names: { actor: marco, person: null, company: "Ortofrutta Bianchi" } },
  { id: "e2", createdAt: "2026-12-08T16:05:00Z", section: "aziende", action: "sell_request.rejected", details: { request_id: "x", company_id: "x", reason: "Partita IVA non verificabile: chiesti nuovi documenti." }, names: { actor: marco, person: null, company: "Bar Aurora" } },
  { id: "e3", createdAt: "2026-12-07T09:12:00Z", section: "team", action: "modifica_membro", details: { member_id: "x" }, names: { actor: marco, person: "Giulia Verdi", company: null } },
  { id: "e4", createdAt: "2026-12-05T10:30:00Z", section: "impostazioni", action: "esempio_azione.non_tradotta", details: null, names: { actor: marco, person: null, company: null } },
  { id: "e5", createdAt: "2026-12-03T14:20:00Z", section: "team", action: "aggiungi_membro", details: { user_id: "x" }, names: { actor: marco, person: "Giulia Verdi", company: null } },
  { id: "e6", createdAt: "2026-11-21T05:12:00Z", section: "team", action: "riattiva_membro", details: { member_id: "x", user_id: "x", origine: "richiesta_titolare" }, names: { actor: marco, person: "Luca Bianchi", company: null } },
  { id: "e7", createdAt: "2026-11-18T08:00:00Z", section: "team", action: "disattiva_membro", details: { member_id: "x" }, names: { actor: marco, person: "Luca Bianchi", company: null } },
];
