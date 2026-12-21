/** Pure presentation rules for «Le mie richieste» (customer view of own orders). Read-only: never writes or derives stock. */
export type CustomerPrepLine = { itemId: string; requested: number | null; prepared: number | null; unitCode: string | null; state: string };
export type CustomerOrderFacts = {
  status: string;
  deliveryDate: string | null;
  readyAt: string | null;
  preparedAt: string | null;
  inCaricoAt: string | null;
  consegnaStato: string | null;
  consegnaAt: string | null;
  lines: CustomerPrepLine[];
};
export type CustomerOrderState = "in_preparazione" | "in_arrivo" | "consegnato";
export type CustomerPill = "oggi" | "in_arrivo" | "attenzione" | "consegnati" | "prossimi";
export const CUSTOMER_PILLS: readonly CustomerPill[] = ["oggi", "in_arrivo", "attenzione", "consegnati", "prossimi"];
export const CUSTOMER_STATE_LABELS: Record<CustomerOrderState, string> = { in_preparazione: "In preparazione", in_arrivo: "In arrivo", consegnato: "Consegnato" };

/** Delivered wins; then anything that proves the goods left preparation; otherwise still being prepared. */
export function customerOrderState(f: CustomerOrderFacts): CustomerOrderState {
  if (f.consegnaStato === "consegnato" || f.status === "consegnato" || f.status === "chiuso") return "consegnato";
  if (f.readyAt || f.preparedAt || f.inCaricoAt) return "in_arrivo";
  return "in_preparazione";
}

/** A line not worked yet (pending) is never a variation. */
export function lineVariation(l: Pick<CustomerPrepLine, "state" | "requested" | "prepared">): "non_disponibile" | "quantita" | null {
  if (l.state === "missing") return "non_disponibile";
  if (l.state === "confirmed" && l.prepared != null && l.requested != null && l.prepared !== l.requested) return "quantita";
  return null;
}

export function hasAttention(f: CustomerOrderFacts): boolean {
  return f.consegnaStato === "non_consegnato" || f.lines.some((l) => lineVariation(l) !== null);
}

export function isCancelled(status: string): boolean {
  return status === "annullato";
}

/** Orders of the chosen day; when that day is today, late undelivered orders (and undated ones) stay with it. */
export function isDayOrder(f: CustomerOrderFacts, day: string, today: string): boolean {
  if (f.deliveryDate === day) return true;
  if (day !== today || customerOrderState(f) === "consegnato") return false;
  return f.deliveryDate === null || f.deliveryDate < today;
}

export function matchesPill(f: CustomerOrderFacts, pill: CustomerPill, day: string, today: string): boolean {
  if (isCancelled(f.status)) return false;
  if (pill === "prossimi") return f.deliveryDate !== null && f.deliveryDate > day;
  if (!isDayOrder(f, day, today)) return false;
  if (pill === "in_arrivo") return customerOrderState(f) === "in_arrivo";
  if (pill === "attenzione") return hasAttention(f);
  if (pill === "consegnati") return customerOrderState(f) === "consegnato";
  return true;
}

/** Counts cover the whole day: the search text is never an input here. */
export function pillCounts(orders: readonly CustomerOrderFacts[], day: string, today: string): Record<CustomerPill, number> {
  const counts: Record<CustomerPill, number> = { oggi: 0, in_arrivo: 0, attenzione: 0, consegnati: 0, prossimi: 0 };
  for (const o of orders) for (const pill of CUSTOMER_PILLS) if (matchesPill(o, pill, day, today)) counts[pill] += 1;
  return counts;
}

/** Urgency: the chosen day first, then every other order by date; undated last. */
export function compareUrgency(a: CustomerOrderFacts, b: CustomerOrderFacts, day: string): number {
  const first = Number(b.deliveryDate === day) - Number(a.deliveryDate === day);
  return first || (a.deliveryDate ?? "9999-12-31").localeCompare(b.deliveryDate ?? "9999-12-31");
}

export function formatQuantity(quantity: number | null, unit: string | null): string {
  if (quantity == null) return "—";
  const n = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 }).format(quantity);
  return unit ? `${n} ${unit}` : n;
}

/** HH:MM in Rome, or null when the instant is missing or unreadable. */
export function romeTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}
