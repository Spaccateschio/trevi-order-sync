/** Regole pure del riepilogo in Home: giorni nel fuso Europe/Rome, somme e classifica. Nessuna lettura qui. */

export type HomeDocLine = { description: string | null; qty: number | null; um: string | null; total: number | null };
export type HomeDeliveredDoc = { consegnaAt: string; lines: HomeDocLine[] };
export type HomeDayDeliveries = { day: string; count: number; amount: number };
export type HomeDayCount = { day: string; count: number };
export type HomeTopProduct = { description: string; unit: string; quantity: number };
export type HomeIssue = { orderId: string; label: string; docNumber: string | null };

export type HomeSummary = {
  isAdmin: boolean;
  toPrepare: number | null;
  inProgress: number | null;
  shoppingRows: number | null;
  deliveriesInTransit: number | null;
  /** null = stato non leggibile per questo ruolo. */
  hopperOnline: boolean | null;
  issues: HomeIssue[];
  /** Consegne «consegnato» per giorno (ultimi 7, dal più vecchio a oggi); amount è null per chi non è amministratore. */
  deliveries: { day: string; count: number; amount: number | null }[] | null;
  topProducts: HomeTopProduct[] | null;
  readyOrders: HomeDayCount[] | null;
};

const ROME_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" });

/** Giorno di calendario a Roma (AAAA-MM-GG) di un istante. */
export function romeDay(value: string | Date): string {
  return ROME_DAY.format(typeof value === "string" ? new Date(value) : value);
}

/** Ultimi `count` giorni di Roma, dal più vecchio a oggi compreso. */
export function lastRomeDays(now: Date, count = 7): string[] {
  const [y, m, d] = romeDay(now).split("-").map(Number) as [number, number, number];
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(y, m - 1, d - (count - 1 - i))).toISOString().slice(0, 10));
}

/** Importo del documento: somma di lines[].total (già senza IVA), calcolata in centesimi. */
export function linesAmountCents(lines: HomeDocLine[]): number {
  return lines.reduce((sum, l) => sum + (typeof l.total === "number" && Number.isFinite(l.total) ? Math.round(l.total * 100) : 0), 0);
}

export function dailyDeliveries(docs: HomeDeliveredDoc[], days: string[]): HomeDayDeliveries[] {
  const byDay = new Map(days.map((day) => [day, { count: 0, cents: 0 }]));
  for (const doc of docs) {
    const bucket = byDay.get(romeDay(doc.consegnaAt));
    if (!bucket) continue;
    bucket.count += 1;
    bucket.cents += linesAmountCents(doc.lines);
  }
  return days.map((day) => ({ day, count: byDay.get(day)!.count, amount: byDay.get(day)!.cents / 100 }));
}

export function dailyCounts(instants: string[], days: string[]): HomeDayCount[] {
  const byDay = new Map(days.map((day) => [day, 0]));
  for (const at of instants) {
    const day = romeDay(at);
    if (byDay.has(day)) byDay.set(day, byDay.get(day)! + 1);
  }
  return days.map((day) => ({ day, count: byDay.get(day)! }));
}

/** Classifica per quantità: stessa descrizione con unità diverse resta su righe separate, mai sommata. */
export function topProducts(docs: HomeDeliveredDoc[], limit = 5): HomeTopProduct[] {
  const groups = new Map<string, HomeTopProduct>();
  for (const doc of docs) {
    for (const line of doc.lines) {
      const description = line.description?.trim();
      if (!description || typeof line.qty !== "number" || !Number.isFinite(line.qty)) continue;
      const unit = line.um?.trim() ?? "";
      const key = `${description.toLocaleLowerCase("it")}|${unit.toLocaleLowerCase("it")}`;
      const group = groups.get(key) ?? { description, unit, quantity: 0 };
      group.quantity += line.qty;
      groups.set(key, group);
    }
  }
  return [...groups.values()]
    .map((g) => ({ ...g, quantity: Math.round(g.quantity * 1000) / 1000 }))
    .filter((g) => g.quantity > 0)
    .sort((a, b) => b.quantity - a.quantity || a.description.localeCompare(b.description, "it"))
    .slice(0, limit);
}

/** Testo della riga di Attenzione: numero Danea se presente, altrimenti numero dell'ordine. */
export function issueLabel(issue: { danea_number: number | null; order_number: string | null }): string {
  const number = typeof issue.danea_number === "number" ? String(issue.danea_number) : issue.order_number?.trim();
  return number ? `Ordine ${number} da controllare` : "Ordine da controllare";
}

export function parseDocLines(value: unknown): HomeDocLine[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const l = raw as Record<string, unknown>;
    const num = (v: unknown) => (typeof v === "number" ? v : null);
    const str = (v: unknown) => (typeof v === "string" ? v : null);
    return [{ description: str(l["description"]), qty: num(l["qty"]), um: str(l["um"]), total: num(l["total"]) }];
  });
}
