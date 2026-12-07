/** Grafici della home (home_week_charts): ultimi 7 giorni, sola lettura. Qui solo mappatura e testi. */

/** Un valore è null quando il database non lo consegna (blocco non permesso dal ruolo): mai «0» al suo posto. */
export type HomeWeekDay = { day: string; delivered: number | null; amount: number | null };
export type HomeWeekCharts = { sales: boolean; deliveries: boolean; days: HomeWeekDay[] };
export type HomeWeekChartKind = "sales" | "deliveries";

const numberOrNull = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
};

/** null quando il database non risponde (nessun grafico permesso). Senza un sì esplicito del database gli importi restano assenti. */
export function parseHomeWeekCharts(raw: unknown): HomeWeekCharts | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const sales = row["sales"] === true;
  const deliveries = row["deliveries"] === true;
  const days = (Array.isArray(row["days"]) ? row["days"] : []).flatMap((entry): HomeWeekDay[] => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const item = entry as Record<string, unknown>;
    const day = typeof item["day"] === "string" && /^\d{4}-\d{2}-\d{2}/.test(item["day"]) ? item["day"].slice(0, 10) : null;
    return day ? [{ day, delivered: deliveries ? numberOrNull(item["delivered"]) : null, amount: sales ? numberOrNull(item["amount"]) : null }] : [];
  });
  return { sales, deliveries, days };
}

/** Barre di un grafico: null se il ruolo non lo può vedere. Un giorno senza valore non diventa una barra a zero inventata: il grafico intero manca. */
export function weekChartBars(charts: HomeWeekCharts | null, kind: HomeWeekChartKind): { day: string; value: number }[] | null {
  if (!charts || !(kind === "sales" ? charts.sales : charts.deliveries)) return null;
  const bars = charts.days.map((item) => ({ day: item.day, value: kind === "sales" ? item.amount : item.delivered }));
  return bars.every((bar): bar is { day: string; value: number } => bar.value !== null) ? bars : null;
}

export const weekChartEmpty = (bars: { value: number }[]) => !bars.some((bar) => bar.value !== 0);

/** Testi dei due grafici. «Senza IVA» non compare finché Trevi Incassi non conferma che il totale di riga è al netto. */
export const WEEK_CHARTS = {
  sales: { subtitle: "Ultimi 7 giorni", note: "Dalle righe dei DDT arrivati in app e consegnati.", label: "Importo" },
  deliveries: { subtitle: "Ultimi 7 giorni", note: "Solo i DDT di cui Incassi ha comunicato la consegna.", label: "Consegne" },
} as const;
