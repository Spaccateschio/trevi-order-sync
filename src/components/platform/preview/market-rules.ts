/** Regole pure delle analisi piattaforma (anteprima): soglia di riservatezza, periodi e confronti. Nessuna lettura. */

/** Ogni media, classifica o confronto vale solo con almeno questo numero di aziende distinte. */
export const MIN_COMPANIES = 5;

export const PERIODS = [7, 30, 90, 365] as const;
export type Period = (typeof PERIODS)[number];
export const DEFAULT_PERIOD: Period = 30;
export const PERIOD_LABEL: Record<Period, string> = { 7: "7 giorni", 30: "30 giorni", 90: "90 giorni", 365: "12 mesi" };

export function toPeriod(value: unknown): Period {
  const number = Number(value);
  return PERIODS.find((period) => period === number) ?? DEFAULT_PERIOD;
}

export type Guarded<T> = { ok: true; value: T } | { ok: false };

/** Sotto soglia il valore non esce dalla regola: lo schermo può mostrare solo «dati insufficienti». */
export function guard<T>(value: T, companies: number): Guarded<T> {
  return companies >= MIN_COMPANIES ? { ok: true, value } : { ok: false };
}

export type Comparison = { delta: number; percent: number | null; direction: "su" | "giu" | "uguale" };

/** Confronto col periodo precedente; senza periodo precedente la percentuale non esiste (mai +∞). */
export function comparePeriods(current: number, previous: number): Comparison {
  const delta = current - previous;
  return {
    delta,
    percent: previous > 0 ? Math.round((delta / previous) * 1000) / 10 : null,
    direction: delta > 0 ? "su" : delta < 0 ? "giu" : "uguale",
  };
}

/** Ultimi N giorni e gli N giorni subito prima, dalla serie giornaliera (ultimo elemento = oggi). */
export function splitPeriods(daily: readonly number[], period: Period): { current: number[]; previous: number[] } {
  const end = daily.length;
  return {
    current: daily.slice(Math.max(0, end - period), end),
    previous: daily.slice(Math.max(0, end - period * 2), Math.max(0, end - period)),
  };
}

/** Giorni per punto del grafico: giorno fino a 30 giorni, settimana a 90, mese a 12 mesi. */
export function bucketSize(period: Period): number {
  return period <= 30 ? 1 : period === 90 ? 7 : 30;
}

/** Raggruppa partendo dalla fine, così il punto più recente è sempre completo. */
export function bucketFromEnd(values: readonly number[], size: number): number[] {
  const buckets: number[] = [];
  for (let end = values.length; end > 0; end -= size) {
    buckets.unshift(values.slice(Math.max(0, end - size), end).reduce((sum, value) => sum + value, 0));
  }
  return buckets;
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Prezzo medio pesato sulle quantità; senza quantità non c'è media. */
export function weightedAverage(rows: readonly { price: number; quantity: number }[]): number | null {
  const quantity = sum(rows.map((row) => row.quantity));
  if (quantity <= 0) return null;
  return Math.round((sum(rows.map((row) => row.price * row.quantity)) / quantity) * 100) / 100;
}

/** Righe mostrabili prima (in ordine di valore), quelle sotto soglia in fondo senza numero. */
export function rankGuarded<T extends { companies: number }>(rows: readonly T[], value: (row: T) => number): (T & { shown: Guarded<number> })[] {
  return rows
    .map((row) => ({ ...row, shown: guard(value(row), row.companies) }))
    .sort((a, b) => (a.shown.ok === b.shown.ok ? (b.shown.ok && a.shown.ok ? b.shown.value - a.shown.value : 0) : a.shown.ok ? -1 : 1));
}

/** Fasce piccole unite alla vicina: così una fascia nascosta non si ricava per differenza dal totale. */
export function mergeSmallGroups(groups: readonly { label: string; companies: number }[]): { label: string; companies: number }[] {
  const merged = groups.map((group) => ({ label: group.label, companies: group.companies }));
  for (;;) {
    const small = merged.findIndex((group) => group.companies < MIN_COMPANIES);
    if (small === -1 || merged.length < 2) return merged;
    const first = small === 0 ? 0 : small - 1;
    const a = merged[first];
    const b = merged[first + 1];
    if (!a || !b) return merged;
    merged.splice(first, 2, { label: `${a.label} + ${b.label}`, companies: a.companies + b.companies });
  }
}
