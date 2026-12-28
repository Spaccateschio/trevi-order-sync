/**
 * Preparazione divisa per giorno di consegna: solo presentazione, nessuna scrittura.
 * «Oggi» è il giorno dell'azienda (Europe/Rome, come il resto della Preparazione), mai quello del telefono.
 */
import { preparationStage, type PreparationOrder } from "./preparation";

type DayOrder = Pick<PreparationOrder, "deliveryDate" | "timeFrom" | "number" | "stage" | "hasDdt" | "readyAt" | "lines" | "status" | "assignedMemberId">;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Giorno di oggi per l'azienda, come «aaaa-mm-gg». */
export function preparationToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
const plusDays = (iso: string, days: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, (d ?? 1) + days)).toISOString().slice(0, 10);
};
const WEEKDAYS = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];
const split = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return { y: y ?? "", m: m ?? "", d: d ?? "", weekday: WEEKDAYS[new Date(`${iso}T12:00:00Z`).getUTCDay()] ?? "" };
};
/** «gg/mm/aaaa»; un valore inatteso resta com'è. */
export function preparationItDate(iso: string | null | undefined) {
  if (!iso || !ISO.test(iso)) return iso ?? "";
  const p = split(iso);
  return `${p.d}/${p.m}/${p.y}`;
}
/** «Mercoledì 30/12». */
export function preparationWeekdayDate(iso: string) {
  const p = split(iso);
  return `${p.weekday} ${p.d}/${p.m}`;
}
/** Giorno come lo legge chi prepara: «Oggi», «Domani», altrimenti giorno e data; senza data «Senza data». */
export function preparationDayName(iso: string | null | undefined, today: string) {
  if (!iso || !ISO.test(iso)) return "Senza data";
  if (iso === today) return "Oggi";
  if (iso === plusDays(today, 1)) return "Domani";
  return preparationWeekdayDate(iso);
}
const time = (o: Pick<PreparationOrder, "timeFrom"> & { timeTo?: string | null }, range: boolean) =>
  o.timeFrom ? `${o.timeFrom.slice(0, 5)}${range && o.timeTo ? `–${o.timeTo.slice(0, 5)}` : ""}` : null;
/** Riga della card: «Oggi · 07:30», «Mercoledì 30/12 · 07:30», «Senza data». */
export function preparationCardDay(o: Pick<PreparationOrder, "deliveryDate" | "timeFrom">, today: string) {
  return [preparationDayName(o.deliveryDate, today), time(o, false)].filter(Boolean).join(" · ");
}
/** Dettaglio e stampa: giorno in italiano con data intera e orario. */
export function preparationDeliveryLine(o: Pick<PreparationOrder, "deliveryDate" | "timeFrom" | "timeTo">, today?: string) {
  if (!o.deliveryDate || !ISO.test(o.deliveryDate)) return `Data non indicata · ${time(o, true) ?? "Orario non indicato"}`;
  const near = today && (o.deliveryDate === today || o.deliveryDate === plusDays(today, 1)) ? `${preparationDayName(o.deliveryDate, today)} · ` : "";
  return `${near}${split(o.deliveryDate).weekday} ${preparationItDate(o.deliveryDate)} · ${time(o, true) ?? "Orario non indicato"}`;
}
/** Consegna dopo oggi: l'ordine si vede sempre, ma aprirlo non lo prende. */
export function preparationIsFuture(o: Pick<PreparationOrder, "deliveryDate">, today: string) {
  return Boolean(o.deliveryDate && ISO.test(o.deliveryDate) && o.deliveryDate > today);
}
/** Etichetta evidente delle card future: «Per domani», «Per mercoledì 30/12». */
export function preparationFutureTag(o: Pick<PreparationOrder, "deliveryDate">, today: string) {
  if (!preparationIsFuture(o, today) || !o.deliveryDate) return null;
  return `Per ${preparationDayName(o.deliveryDate, today).toLowerCase()}`;
}
export type PreparationDayGroup<T> = { key: string; label: string; orders: T[] };
const byTime = (a: DayOrder, b: DayOrder) =>
  (a.timeFrom ?? "99").localeCompare(b.timeFrom ?? "99") || (a.number ?? "").localeCompare(b.number ?? "", "it", { numeric: true });
/**
 * Titoli per giorno, in quest'ordine: giorni passati, «Oggi», «Senza data», «Domani», poi i giorni successivi.
 * Un giorno passato è «In ritardo» finché l'ordine non è pronto; gli ordini già pronti stanno sotto «Giorni passati».
 * Dentro ogni giorno per orario (senza orario in fondo).
 */
export function preparationDayGroups<T extends DayOrder>(orders: T[], today: string): PreparationDayGroup<T>[] {
  const tomorrow = plusDays(today, 1);
  const late: T[] = [], past: T[] = [], now: T[] = [], none: T[] = [], next: T[] = [];
  const later = new Map<string, T[]>();
  for (const o of orders) {
    const d = o.deliveryDate && ISO.test(o.deliveryDate) ? o.deliveryDate : null;
    if (d === null) none.push(o);
    else if (d < today) (preparationStage(o) === "pronto" ? past : late).push(o);
    else if (d === today) now.push(o);
    else if (d === tomorrow) next.push(o);
    else later.set(d, [...(later.get(d) ?? []), o]);
  }
  const byDayThenTime = (a: T, b: T) => (a.deliveryDate ?? "").localeCompare(b.deliveryDate ?? "") || byTime(a, b);
  const groups: PreparationDayGroup<T>[] = [
    { key: "late", label: "In ritardo", orders: late.sort(byDayThenTime) },
    { key: "past", label: "Giorni passati", orders: past.sort(byDayThenTime) },
    { key: "today", label: "Oggi", orders: now.sort(byTime) },
    { key: "none", label: "Senza data", orders: none.sort(byTime) },
    { key: "tomorrow", label: "Domani", orders: next.sort(byTime) },
    ...[...later.keys()].sort().map((d) => ({ key: d, label: preparationWeekdayDate(d), orders: (later.get(d) ?? []).sort(byTime) })),
  ];
  return groups.filter((g) => g.orders.length > 0);
}
/** Riga compatta in alto: «In ritardo 2 · Oggi 5 · Domani 3 · Dopo 2». «In ritardo» solo se ce ne sono. Conta gli ordini ancora da lavorare. */
export function preparationDaySummary(orders: DayOrder[], today: string) {
  const tomorrow = plusDays(today, 1);
  let late = 0, now = 0, next = 0, after = 0;
  for (const o of orders) {
    if (preparationStage(o) === "pronto" || preparationStage(o) === null) continue;
    const d = o.deliveryDate && ISO.test(o.deliveryDate) ? o.deliveryDate : null;
    if (d === null) continue;
    else if (d < today) late += 1;
    else if (d === today) now += 1;
    else if (d === tomorrow) next += 1;
    else after += 1;
  }
  return [...(late ? [`In ritardo ${late}`] : []), `Oggi ${now}`, `Domani ${next}`, `Dopo ${after}`].join(" · ");
}
