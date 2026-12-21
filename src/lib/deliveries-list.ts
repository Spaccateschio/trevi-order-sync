/** Regole pure dell'elenco Consegne (sola lettura): stato, contatori, ricerca, filtri e giorni nel fuso Europe/Rome. Nessuna lettura qui. */
import { romeDay } from "@/lib/home-summary";

export type DeliveryDoc = {
  id: string;
  docType: string;
  docNumber: string | null;
  docDate: string | null;
  customerCode: string | null;
  buyerName: string | null;
  purchaseOrderId: string | null;
  linkStatus: string;
  preparedAt: string | null;
  inCaricoAt: string | null;
  consegnaStato: string | null;
  consegnaAt: string | null;
};

export type DeliveryState = "consegnato" | "non_consegnato" | "in_carico" | "preparato" | "ricevuto";
export type DeliveryFilter = "tutti" | "consegnati" | "non_consegnati" | "in_carico";

export const DELIVERY_STATE_LABEL: Record<DeliveryState, string> = {
  consegnato: "Consegnato",
  non_consegnato: "Non consegnato",
  in_carico: "In carico",
  preparato: "Preparato",
  ricevuto: "Ricevuto",
};

export const DELIVERY_FILTERS: readonly { key: DeliveryFilter; label: string }[] = [
  { key: "tutti", label: "Tutti" },
  { key: "consegnati", label: "Consegnati" },
  { key: "non_consegnati", label: "Non consegnati" },
  { key: "in_carico", label: "In carico" },
];

const FILTER_STATE: Record<Exclude<DeliveryFilter, "tutti">, DeliveryState> = {
  consegnati: "consegnato",
  non_consegnati: "non_consegnato",
  in_carico: "in_carico",
};

/** L'esito della consegna ha la precedenza, poi «in carico», poi «preparato». */
export function deliveryState(doc: Pick<DeliveryDoc, "consegnaStato" | "inCaricoAt" | "preparedAt">): DeliveryState {
  if (doc.consegnaStato === "consegnato") return "consegnato";
  if (doc.consegnaStato === "non_consegnato") return "non_consegnato";
  if (doc.inCaricoAt) return "in_carico";
  if (doc.preparedAt) return "preparato";
  return "ricevuto";
}

/** Nome dell'azienda collegata se leggibile, altrimenti il codice cliente. */
export function deliveryCustomer(doc: Pick<DeliveryDoc, "buyerName" | "customerCode">): string {
  return doc.buyerName?.trim() || doc.customerCode?.trim() || "Cliente non indicato";
}

export function deliveryDocLabel(doc: Pick<DeliveryDoc, "docType" | "docNumber">): string {
  const type = doc.docType === "ddt" ? "DDT" : doc.docType === "preventivo" ? "Preventivo" : doc.docType;
  return doc.docNumber?.trim() ? `${type} ${doc.docNumber.trim()}` : `${type} senza numero`;
}

export function needsReview(doc: Pick<DeliveryDoc, "linkStatus">): boolean {
  return doc.linkStatus === "da_controllare";
}

/** Contatori dell'intero giorno: non dipendono da ricerca e filtri. */
export function deliveryCounts(docs: readonly DeliveryDoc[]) {
  return {
    total: docs.length,
    delivered: docs.filter((d) => deliveryState(d) === "consegnato").length,
    notDelivered: docs.filter((d) => deliveryState(d) === "non_consegnato").length,
    toReview: docs.filter(needsReview).length,
  };
}

export function filterDeliveries(docs: readonly DeliveryDoc[], search: string, filter: DeliveryFilter): DeliveryDoc[] {
  const needle = search.trim().toLocaleLowerCase("it");
  return docs.filter((doc) => {
    if (filter !== "tutti" && deliveryState(doc) !== FILTER_STATE[filter]) return false;
    if (!needle) return true;
    return [doc.buyerName, doc.customerCode, doc.docNumber].some((value) => value?.toLocaleLowerCase("it").includes(needle));
  });
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Oggi a Roma (AAAA-MM-GG). */
export function todayInRome(now: Date = new Date()): string {
  return romeDay(now);
}

export function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

const DAY_LABEL = new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" });
const ROME_TIME = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });

export function dayLabel(day: string): string {
  return DAY_LABEL.format(new Date(`${day}T00:00:00Z`));
}

/** Orario di consegna a Roma (HH:MM), null se manca. */
export function deliveryTime(consegnaAt: string | null): string | null {
  if (!consegnaAt) return null;
  const date = new Date(consegnaAt);
  return Number.isNaN(date.getTime()) ? null : ROME_TIME.format(date);
}
