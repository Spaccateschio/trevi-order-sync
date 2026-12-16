/** Regole pure che trasformano le letture reali (già filtrate dalla soglia nel database) in ciò che lo schermo mostra.
 * Un valore null arriva dal database quando è sotto soglia: qui non viene mai ricostruito né stimato. */
import type { TrendPoint } from "./market-demo-data";
import { bucketFromEnd, bucketSize, comparePeriods, sum, type Comparison, type Period } from "./market-rules";

export type ActivityDay = { day: string; orders: number | null; companies: number | null; sellers: number | null; users: number; visits: number };
export type LiveTrend = { points: TrendPoint[]; total: number; before: number | null; comparison: Comparison };

export const NO_COMPARISON: Comparison = { delta: 0, percent: null, direction: "uguale" };

/** Giorno AAAA-MM-GG → etichetta del grafico, senza passare dal fuso del dispositivo. */
export function dayLabel(iso: string, monthly: boolean): string {
  const [year = 0, month = 1, day = 1] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return monthly
    ? date.toLocaleDateString("it-IT", { month: "short", timeZone: "UTC" })
    : date.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
}

/** Confronto solo quando il periodo precedente è mostrabile; altrimenti «nessun confronto». */
export function guardedComparison(current: number, previous: number | null): Comparison {
  return previous === null ? NO_COMPARISON : comparePeriods(current, previous);
}

/** Serie giornaliera lunga due periodi (ultimo elemento = oggi). Periodo scelto sotto soglia → null: «dati insufficienti».
 * Periodo precedente sotto soglia → grafico senza linea di confronto. */
export function liveTrend(series: readonly ActivityDay[], period: Period, pick: (day: ActivityDay) => number | null, mode: "somma" | "media" = "somma"): LiveTrend | null {
  const days = series.slice(-period);
  const current = days.map(pick);
  const previous = series.slice(-period * 2, -period).map(pick);
  if (current.length === 0 || current.some((value) => value === null)) return null;
  const now = current as number[];
  const before = previous.length === period && previous.every((value) => value !== null) ? (previous as number[]) : null;
  const size = bucketSize(period);
  const scale = (values: number[], length: number) => values.map((value, index) =>
    mode === "somma" ? value : Math.round(value / Math.max(1, index === 0 ? length - (values.length - 1) * size : size)));
  const nowBuckets = scale(bucketFromEnd(now, size), now.length);
  const beforeBuckets = before ? scale(bucketFromEnd(before, size), before.length) : null;
  const points: TrendPoint[] = nowBuckets.map((attuale, index) => {
    const end = days[days.length - 1 - (nowBuckets.length - 1 - index) * size];
    return { label: end ? dayLabel(end.day, size >= 30) : "", attuale, precedente: beforeBuckets ? (beforeBuckets[index] ?? 0) : null };
  });
  const total = mode === "somma" ? sum(now) : Math.round(sum(now) / now.length);
  const earlier = before ? (mode === "somma" ? sum(before) : Math.round(sum(before) / before.length)) : null;
  return { points, total, before: earlier, comparison: guardedComparison(total, earlier) };
}

const romeDay = (date: Date) => date.toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });

/** «oggi 19:40», «ieri 19:40», «12/12 19:40»; senza data «mai». Giorno di Roma. */
export function whenLabel(iso: string | null, now: Date): string {
  if (!iso) return "mai";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "mai";
  const time = date.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
  const day = romeDay(date);
  if (day === romeDay(now)) return `oggi ${time}`;
  if (day === romeDay(new Date(now.getTime() - 86_400_000))) return `ieri ${time}`;
  return `${date.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", timeZone: "Europe/Rome" })} ${time}`;
}

/** Da quanto aspetta la richiesta più vecchia. */
export function waitingLabel(iso: string | null, now: Date): string {
  if (!iso) return "";
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (!Number.isFinite(days) || days < 1) return "La più vecchia è di oggi";
  return days === 1 ? "La più vecchia aspetta da 1 giorno" : `La più vecchia aspetta da ${days} giorni`;
}

export const USAGE_ROLE_LABELS: Record<string, string> = {
  amministratore: "Amministratore", operatore: "Operatore", trasportatore: "Trasportatore", non_indicato: "Non indicato", altri: "Altri",
};
export const USAGE_KIND_LABELS: Record<string, string> = {
  compra: "Compra", vende: "Vende", compra_vende: "Compra e vende", non_indicato: "Non indicato", altri: "Altri",
};

/** Quote su 100 delle visite, per ruolo o tipo azienda. */
export function shares(rows: readonly { label: string; visits: number }[]): { label: string; share: number }[] {
  const total = sum(rows.map((row) => row.visits));
  return total <= 0 ? [] : rows.map((row) => ({ label: row.label, share: Math.round((row.visits / total) * 100) }));
}
