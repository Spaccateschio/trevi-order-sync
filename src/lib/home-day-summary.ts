/** Riepilogo del giorno della home: sola lettura da home_day_summary, qui solo mappatura e testi. */
export type HomeDaySummary = {
  toPrepare: number;
  inProgress: number;
  readyToday: number;
  deliveriesToday: number;
  deliveredToday: number;
  collectedToday: number;
  invoicedToday: number;
  topProduct: string | null;
  pendingDdt: number;
  changeRequests: number;
  autoCloseIssues: number;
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
  return {
    toPrepare: num(row["toPrepare"]),
    inProgress: num(row["inProgress"]),
    readyToday: num(row["readyToday"]),
    deliveriesToday: num(row["deliveriesToday"]),
    deliveredToday: num(row["deliveredToday"]),
    collectedToday: num(row["collectedToday"]),
    invoicedToday: num(row["invoicedToday"]),
    topProduct: typeof top === "string" && top.trim() ? top.trim() : null,
    pendingDdt: num(row["pendingDdt"]),
    changeRequests: num(row["changeRequests"]),
    autoCloseIssues: num(row["autoCloseIssues"]),
  };
}

/** Importo intero in euro, come nel riepilogo approvato: «3.480 €» (migliaia sempre separate). */
export function formatHomeEuro(value: number) {
  const rounded = Math.round(value);
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${rounded < 0 ? "-" : ""}${digits} €`;
}

export type HomeAlert = { key: "pendingDdt" | "changeRequests" | "autoCloseIssues"; title: string };

/** Solo le voci con qualcosa da fare: nessun avviso a zero. */
export function homeAlerts(summary: HomeDaySummary): HomeAlert[] {
  const alerts: HomeAlert[] = [];
  if (summary.changeRequests > 0) alerts.push({ key: "changeRequests", title: summary.changeRequests === 1 ? "1 richiesta di modifica ordine" : `${summary.changeRequests} richieste di modifica ordine` });
  if (summary.autoCloseIssues > 0) alerts.push({ key: "autoCloseIssues", title: summary.autoCloseIssues === 1 ? "1 ordine da controllare" : `${summary.autoCloseIssues} ordini da controllare` });
  if (summary.pendingDdt > 0) alerts.push({ key: "pendingDdt", title: `${summary.pendingDdt} DDT da abbinare` });
  return alerts;
}
