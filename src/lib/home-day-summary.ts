/** Riepilogo del giorno della home: sola lettura da home_day_summary, qui solo mappatura e testi. */
import { parseHomeBlocks, type HomeBlock } from "./home-layout";

/** Un numero è null quando il database non lo consegna (blocco non visibile per il ruolo) o non è leggibile: la home mostra «—», mai «0». */
export type HomeDaySummary = {
  toPrepare: number | null;
  inProgress: number | null;
  readyToday: number | null;
  deliveriesToday: number | null;
  deliveredToday: number | null;
  /** Come deliveriesPending: i DDT senza stato da Incassi non sono «rimasti». */
  deliveriesRemaining: number | null;
  /** DDT di oggi in tre categorie distinte (regola nel database: _home_delivery_rows). */
  deliveriesDelivered: number | null;
  /** Stato comunicato da Incassi ma non ancora consegnato. */
  deliveriesPending: number | null;
  /** Nessuno stato comunicato da Incassi: né consegnati né da consegnare. */
  deliveriesUnreported: number | null;
  /** null = l'utente non può vedere gli importi (regola nel database: can_see_amounts). */
  collectedToday: number | null;
  invoicedToday: number | null;
  canSeeAmounts: boolean;
  topProduct: string | null;
  pendingDdt: number | null;
  /** DDT senza ordine di clienti collegati all'app: gli unici DDT urgenti. */
  pendingDdtLinked: number | null;
  changeRequests: number | null;
  autoCloseIssues: number | null;
  /** Blocchi visibili per il ruolo, decisi dal database (home_visible_blocks). */
  blocks: HomeBlock[];
};

const count = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
};

const num = (value: unknown) => {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};

/** null quando l'azienda non vende o la risposta non è leggibile: la home resta com'è. */
export function parseHomeDaySummary(raw: unknown): HomeDaySummary | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const top = row["topProduct"];
  // Senza un sì esplicito del database gli importi restano nascosti.
  const canSeeAmounts = row["canSeeAmounts"] === true;
  const amount = (value: unknown) => (canSeeAmounts && value !== null && value !== undefined ? num(value) : null);
  return {
    toPrepare: count(row["toPrepare"]),
    inProgress: count(row["inProgress"]),
    readyToday: count(row["readyToday"]),
    deliveriesToday: count(row["deliveriesToday"]),
    deliveredToday: count(row["deliveredToday"]),
    deliveriesRemaining: count(row["deliveriesRemaining"]),
    deliveriesDelivered: count(row["deliveriesDelivered"]),
    deliveriesPending: count(row["deliveriesPending"]),
    deliveriesUnreported: count(row["deliveriesUnreported"]),
    collectedToday: amount(row["collectedToday"]),
    invoicedToday: amount(row["invoicedToday"]),
    canSeeAmounts,
    topProduct: typeof top === "string" && top.trim() ? top.trim() : null,
    pendingDdt: count(row["pendingDdt"]),
    pendingDdtLinked: count(row["pendingDdtLinked"]),
    changeRequests: count(row["changeRequests"]),
    autoCloseIssues: count(row["autoCloseIssues"]),
    blocks: parseHomeBlocks(row["blocks"]),
  };
}

/** Importo intero in euro, come nel riepilogo approvato: «3.480 €» (migliaia sempre separate). */
export function formatHomeEuro(value: number) {
  const rounded = Math.round(value);
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${rounded < 0 ? "-" : ""}${digits} €`;
}

/** Importo del riepilogo: «—» quando il database non lo ha consegnato. */
export function formatHomeAmount(value: number | null) {
  return value === null ? "—" : formatHomeEuro(value);
}

export type HomeAlert = { key: "pendingDdt" | "changeRequests" | "autoCloseIssues"; title: string; hint: string; urgent: boolean };

const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/** Solo le voci con qualcosa da fare. Urgenti: richieste di modifica e ordini da controllare; i DDT da abbinare sono sempre informativi (scelta di Andrea del 07/12). */
export function homeAlerts(summary: HomeDaySummary): HomeAlert[] {
  const alerts: HomeAlert[] = [];
  const changes = summary.changeRequests ?? 0;
  const issues = summary.autoCloseIssues ?? 0;
  const pending = summary.pendingDdt ?? 0;
  if (changes > 0) alerts.push({ key: "changeRequests", urgent: true, hint: "Da decidere", title: plural(changes, "richiesta di modifica in attesa", "richieste di modifica in attesa") });
  if (issues > 0) alerts.push({ key: "autoCloseIssues", urgent: true, hint: "Chiusura automatica non riuscita", title: plural(issues, "ordine da controllare", "ordini da controllare") });
  if (pending > 0) alerts.push({ key: "pendingDdt", urgent: false, hint: "DDT senza ordine in app", title: plural(pending, "DDT da abbinare", "DDT da abbinare") });
  return alerts;
}

/** «Tutto in ordine» quando non resta alcun avviso urgente. */
export function homeAllClear(alerts: HomeAlert[]) {
  return !alerts.some((alert) => alert.urgent);
}
