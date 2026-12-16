import type { StickyNote } from "./sticky-notes-rules";

/** Regole pure del calendario dell'area amministratore. Le date sono testi AAAA-MM-GG, senza fusi orari. */
export const CALENDAR_KINDS = ["scadenza", "da-fare", "promemoria"] as const;
export type CalendarKind = (typeof CALENDAR_KINDS)[number];
export const KIND_LABEL: Record<CalendarKind | "post-it", string> = { scadenza: "Scadenza", "da-fare": "Da fare", promemoria: "Promemoria", "post-it": "Post-it" };

export type CalendarItem = { id: string; title: string; date: string; time: string | null; kind: CalendarKind; done: boolean };

export type CalendarEntry = {
  key: string;
  source: "calendario" | "post-it";
  refId: string;
  title: string;
  date: string;
  time: string | null;
  kind: CalendarKind | "post-it";
  done: boolean;
};

const DAY_MS = 86_400_000;
const toUtc = (date: string) => { const [y = 0, m = 1, d = 1] = date.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const fromUtc = (time: number) => new Date(time).toISOString().slice(0, 10);

export const isIsoDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && fromUtc(toUtc(value)) === value;
export const addDays = (date: string, days: number) => fromUtc(toUtc(date) + days * DAY_MS);

/** I sette giorni della settimana che contiene la data, da lunedì a domenica. */
export function weekOf(date: string): string[] {
  const weekday = (new Date(toUtc(date)).getUTCDay() + 6) % 7;
  const monday = addDays(date, -weekday);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** Voci del calendario più i post-it che hanno una data; quelli senza data non compaiono. Ordine: giorno, poi senza ora, poi ora. */
export function calendarEntries(items: readonly CalendarItem[], notes: readonly StickyNote[]): CalendarEntry[] {
  const fromItems: CalendarEntry[] = items.map((item) => ({ key: `c-${item.id}`, source: "calendario", refId: item.id, title: item.title, date: item.date, time: item.time, kind: item.kind, done: item.done }));
  const fromNotes: CalendarEntry[] = notes.flatMap((note) => note.dueDate === null ? [] : [{ key: `p-${note.id}`, source: "post-it" as const, refId: note.id, title: note.title || note.body || "Post-it", date: note.dueDate, time: null, kind: "post-it" as const, done: note.doneAt !== null }]);
  return [...fromItems, ...fromNotes].sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title, "it"));
}

export const entriesOn = (entries: readonly CalendarEntry[], date: string) => entries.filter((entry) => entry.date === date);
/** Ancora da fare, da oggi in avanti. */
export const upcoming = (entries: readonly CalendarEntry[], today: string, limit = Infinity) => entries.filter((entry) => !entry.done && entry.date >= today).slice(0, limit);
/** Ancora da fare con data già passata. */
export const overdue = (entries: readonly CalendarEntry[], today: string) => entries.filter((entry) => !entry.done && entry.date < today);
/** Giorni che hanno almeno una cosa ancora aperta: sono quelli col segno nel calendario. */
export const markedDays = (entries: readonly CalendarEntry[]) => [...new Set(entries.filter((entry) => !entry.done).map((entry) => entry.date))];

export const CALENDAR_VIEWS = ["mese", "settimana", "elenco"] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];
export const toCalendarView = (value: unknown): CalendarView => CALENDAR_VIEWS.find((view) => view === value) ?? "mese";
