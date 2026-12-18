import { parseAdminRecordCursor } from "./admin-scope-records";

/**
 * Regole pure del «Riepilogo aziende» (solo lettura). I numeri arrivano dal database (admin_companies_summary):
 * qui si leggono, si raggruppano per periodo e si preparano per lo schermo. Un dato assente resta null («—»), mai 0 inventato.
 */
export type SummaryCompany = { id: string; name: string; sells: boolean };
export type SummaryCompanyTotal = { companyId: string; total: number | null; documents: number };
export type SummaryDay = { day: string; total: number | null; documents: number };
export type SummaryProduct = {
  code: string;
  description: string | null;
  unit: string | null;
  quantity: number;
  total: number | null;
  lastPrice: number | null;
  averagePrice: number | null;
  supplier: string | null;
};
export type SummaryDocument = {
  id: string;
  type: string | null;
  subtype: string | null;
  number: string | null;
  date: string | null;
  total: number | null;
  paid: number | null;
  residual: number | null;
  dueDate: string | null;
  paymentState: string | null;
  companyId: string;
  supplier: string | null;
};
export type SummaryCompanyDay = { day: string; companyId: string; total: number | null };
export type SummaryCount = { companyId: string; count: number };
export type SummaryMovement = { kind: "ddt" | "fattura" | "ordine"; date: string; companyId: string; number: string | null; supplier: string | null; total: number | null };
export type AdminSummary = {
  companies: SummaryCompany[];
  selected: string[];
  byCompany: SummaryCompanyTotal[];
  daily: SummaryDay[];
  topBought: SummaryProduct[];
  sells: boolean;
  topSold: SummaryProduct[];
  documents: SummaryDocument[];
  documentTotals: { count: number; total: number | null; residual: number | null };
  orders: number;
  /** Chiavi della Dashboard amministratore: null quando il database non le restituisce (si mostra «—», mai un numero stimato). */
  dailyByCompany: SummaryCompanyDay[] | null;
  lists: SummaryCount[] | null;
  inventories: SummaryCount[] | null;
  recent: SummaryMovement[] | null;
};

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): Raw[] => (Array.isArray(value) ? value.filter(isRecord) : []);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);
const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const count = (value: unknown): number => Math.max(0, Math.trunc(num(value) ?? 0));

function product(row: Raw): SummaryProduct | null {
  const code = text(row["code"]);
  const quantity = num(row["quantity"]);
  if (!code || quantity === null) return null;
  return {
    code,
    description: text(row["description"]),
    unit: text(row["unit"]),
    quantity,
    total: num(row["total"]),
    lastPrice: num(row["lastPrice"]),
    averagePrice: num(row["averagePrice"]),
    supplier: text(row["supplier"]),
  };
}

const counts = (value: unknown): SummaryCount[] | null => (Array.isArray(value)
  ? list(value).flatMap((row) => { const companyId = text(row["companyId"]); return companyId && num(row["count"]) !== null ? [{ companyId, count: count(row["count"]) }] : []; })
  : null);
const MOVEMENT_KINDS = ["ddt", "fattura", "ordine"] as const;

/** Lettura difensiva della risposta del database: una forma inattesa dà null, mai numeri a caso. */
export function parseAdminSummary(raw: unknown): AdminSummary | null {
  if (!isRecord(raw)) return null;
  const totals = isRecord(raw["documentTotals"]) ? raw["documentTotals"] : {};
  return {
    companies: list(raw["companies"]).flatMap((row) => {
      const id = text(row["id"]);
      return id ? [{ id, name: text(row["name"]) ?? "Azienda", sells: row["sells"] === true }] : [];
    }),
    selected: Array.isArray(raw["selected"]) ? raw["selected"].filter((id): id is string => typeof id === "string") : [],
    byCompany: list(raw["byCompany"]).flatMap((row) => {
      const companyId = text(row["companyId"]);
      return companyId ? [{ companyId, total: num(row["total"]), documents: count(row["documents"]) }] : [];
    }),
    daily: list(raw["daily"]).flatMap((row) => {
      const day = text(row["day"]);
      return day ? [{ day: day.slice(0, 10), total: num(row["total"]), documents: count(row["documents"]) }] : [];
    }),
    topBought: list(raw["topBought"]).flatMap((row) => product(row) ?? []),
    sells: raw["sells"] === true,
    topSold: list(raw["topSold"]).flatMap((row) => product(row) ?? []),
    documents: list(raw["documents"]).flatMap((row) => {
      const id = text(row["id"]);
      const companyId = text(row["companyId"]);
      if (!id || !companyId) return [];
      return [{
        id, companyId,
        type: text(row["type"]), subtype: text(row["subtype"]), number: text(row["number"]), date: text(row["date"]),
        total: num(row["total"]), paid: num(row["paid"]), residual: num(row["residual"]), dueDate: text(row["dueDate"]),
        paymentState: text(row["paymentState"]), supplier: text(row["supplier"]),
      }];
    }),
    documentTotals: { count: count(totals["count"]), total: num(totals["total"]), residual: num(totals["residual"]) },
    orders: count(raw["orders"]),
    dailyByCompany: Array.isArray(raw["dailyByCompany"]) ? list(raw["dailyByCompany"]).flatMap((row) => {
      const day = text(row["day"]);
      const companyId = text(row["companyId"]);
      return day && companyId ? [{ day: day.slice(0, 10), companyId, total: num(row["total"]) }] : [];
    }) : null,
    lists: counts(raw["lists"]),
    inventories: counts(raw["inventories"]),
    recent: Array.isArray(raw["recent"]) ? list(raw["recent"]).flatMap((row) => {
      const kind = MOVEMENT_KINDS.find((value) => value === row["kind"]);
      const date = text(row["date"]);
      const companyId = text(row["companyId"]);
      if (!kind || !date || !companyId) return [];
      // Gli ordini non portano mai importi, qualunque cosa arrivi.
      return [{ kind, date: date.slice(0, 10), companyId, number: text(row["number"]), supplier: text(row["supplier"]), total: kind === "ordine" ? null : num(row["total"]) }];
    }) : null,
  };
}

/** Totale acquisti del periodo: somma dei soli DDT ricevuti. Senza importi resta null. */
export function purchaseTotals(rows: readonly SummaryCompanyTotal[]): { total: number | null; documents: number } {
  const amounts = rows.map((row) => row.total).filter((value): value is number => value !== null);
  return {
    total: amounts.length ? Math.round(amounts.reduce((sum, value) => sum + Math.round(value * 100), 0)) / 100 : null,
    documents: rows.reduce((sum, row) => sum + row.documents, 0),
  };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const dayNumber = (value: string) => Date.parse(`${value}T00:00:00.000Z`) / 86_400_000;
export const isDate = (value: unknown): value is string => typeof value === "string" && DATE.test(value) && Number.isFinite(dayNumber(value));

export function romeToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Primo e ultimo giorno di un mese «AAAA-MM». */
export function monthRange(month: string): { from: string; to: string } {
  const [year = 0, index = 1] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, index, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

/** Ultimi mesi, dal più recente: scorciatoie «mese per mese» del filtro periodo. */
export function monthOptions(today: string, howMany = 12): string[] {
  const [year = 0, month = 1] = today.split("-").map(Number);
  return Array.from({ length: howMany }, (_, i) => new Date(Date.UTC(year, month - 1 - i, 1)).toISOString().slice(0, 7));
}

export type PeriodPreset = { key: string; label: string; from: string; to: string };

/** Scorciatoie del pulsante «Periodo»: un solo comando al posto di mese e date insieme. */
export function periodPresets(today: string): PeriodPreset[] {
  const [year = 0, month = 1] = today.split("-").map(Number);
  const previous = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
  return [
    { key: "mese", label: "Mese corrente", ...monthRange(today.slice(0, 7)) },
    { key: "mese_scorso", label: "Mese scorso", ...monthRange(previous) },
    { key: "anno", label: "Anno corrente", from: `${year}-01-01`, to: `${year}-12-31` },
    { key: "anno_scorso", label: "Anno scorso", from: `${year - 1}-01-01`, to: `${year - 1}-12-31` },
  ];
}

const PERIOD_MONTH = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric", timeZone: "UTC" });
const periodDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(2, 4)}`;

/** Testo del pulsante «Periodo»: scorciatoia, mese intero oppure le due date scelte. */
export function periodLabel(period: { from: string; to: string }, today: string): string {
  const preset = periodPresets(today).find((item) => item.from === period.from && item.to === period.to);
  if (preset) return preset.label;
  const month = monthRange(period.from.slice(0, 7));
  if (month.from === period.from && month.to === period.to) {
    const text = PERIOD_MONTH.format(new Date(`${period.from.slice(0, 7)}-01T12:00:00Z`));
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  return `${periodDay(period.from)} – ${periodDay(period.to)}`;
}

export type SummarySearch = { azienda?: string; dal?: string; al?: string; ambito?: "tutte"; sezione?: string; cursore?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Filtri nell'indirizzo: valori non validi vengono ignorati. */
export function parseSummarySearch(search: Record<string, unknown>): SummarySearch {
  const out: SummarySearch = {};
  const company = search["azienda"];
  if (typeof company === "string" && UUID.test(company)) out.azienda = company;
  if (isDate(search["dal"])) out.dal = search["dal"];
  if (isDate(search["al"])) out.al = search["al"];
  if (search["ambito"] === "tutte") out.ambito = "tutte";
  if (typeof search["sezione"] === "string") out.sezione = search["sezione"];
  if (typeof search["cursore"] === "string" && parseAdminRecordCursor(search["cursore"])) out.cursore = search["cursore"];
  return out;
}

export const MAX_PERIOD_DAYS = 1100;

/** Periodo effettivo: predefinito il mese in corso; date invertite vengono scambiate, periodi troppo lunghi accorciati. */
export function resolvePeriod(search: SummarySearch, today: string): { from: string; to: string } {
  const month = monthRange(today.slice(0, 7));
  let from = search.dal ?? (search.al ? monthRange(search.al.slice(0, 7)).from : month.from);
  let to = search.al ?? (search.dal ? monthRange(search.dal.slice(0, 7)).to : month.to);
  if (dayNumber(to) < dayNumber(from)) [from, to] = [to, from];
  if (dayNumber(to) - dayNumber(from) > MAX_PERIOD_DAYS) from = new Date((dayNumber(to) - MAX_PERIOD_DAYS) * 86_400_000).toISOString().slice(0, 10);
  return { from, to };
}

export type SeriesPoint = { key: string; total: number; documents: number };
export type Series = { grain: "giorno" | "mese"; points: SeriesPoint[] };

/** Grafico: giorno per giorno fino a 62 giorni, altrimenti mese per mese. I periodi senza documenti restano a zero documenti. */
export function bucketSeries(daily: readonly SummaryDay[], from: string, to: string): Series {
  const span = dayNumber(to) - dayNumber(from);
  const grain = span <= 62 ? "giorno" : "mese";
  const points = new Map<string, SeriesPoint>();
  if (grain === "giorno") {
    for (let d = dayNumber(from); d <= dayNumber(to); d += 1) {
      const key = new Date(d * 86_400_000).toISOString().slice(0, 10);
      points.set(key, { key, total: 0, documents: 0 });
    }
  } else {
    const [fy = 0, fm = 1] = from.split("-").map(Number);
    for (let i = 0; ; i += 1) {
      const key = new Date(Date.UTC(fy, fm - 1 + i, 1)).toISOString().slice(0, 7);
      if (key > to.slice(0, 7)) break;
      points.set(key, { key, total: 0, documents: 0 });
    }
  }
  for (const row of daily) {
    const point = points.get(grain === "giorno" ? row.day : row.day.slice(0, 7));
    if (!point) continue;
    point.total = Math.round((point.total + (row.total ?? 0)) * 100) / 100;
    point.documents += row.documents;
  }
  return { grain, points: [...points.values()] };
}

/** Etichetta del documento contabile. */
export function documentKind(document: Pick<SummaryDocument, "type" | "subtype">): string {
  if (document.subtype === "nota_credito") return "Nota di credito";
  if (document.subtype === "fattura_riepilogativa") return "Fattura riepilogativa";
  if (document.type === "I") return "Fattura";
  if (document.type === "D") return "DDT";
  return "Documento";
}

/** Conteggio su più aziende: null quando il dato non è disponibile. */
export function countTotal(rows: readonly SummaryCount[] | null): number | null {
  return rows ? rows.reduce((sum, row) => sum + row.count, 0) : null;
}

export type CompanySeriesPoint = { key: string } & Record<string, number | string>;

/** Grafico diviso per azienda: stessi periodi di bucketSeries, una colonna «a0, a1…» per azienda nell'ordine ricevuto. */
export function bucketSeriesByCompany(rows: readonly SummaryCompanyDay[], companyIds: readonly string[], from: string, to: string): { grain: Series["grain"]; points: CompanySeriesPoint[] } {
  const base = bucketSeries([], from, to);
  const slot = new Map(companyIds.map((id, index) => [id, `a${index}`]));
  const points = new Map<string, CompanySeriesPoint>(base.points.map((point) => {
    const row: CompanySeriesPoint = { key: point.key };
    for (const name of slot.values()) row[name] = 0;
    return [point.key, row];
  }));
  for (const row of rows) {
    const name = slot.get(row.companyId);
    const point = points.get(base.grain === "giorno" ? row.day : row.day.slice(0, 7));
    if (!name || !point) continue;
    point[name] = Math.round((Number(point[name] ?? 0) + (row.total ?? 0)) * 100) / 100;
  }
  return { grain: base.grain, points: [...points.values()] };
}
