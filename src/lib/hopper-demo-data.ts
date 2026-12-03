/**
 * Mockup «Tramogge» (Fase 1): solo dati finti e regole pure.
 * Nessuna tabella, funzione, chiave o porta reale.
 */
export type DemoArticle = { code: string; description: string; saleUnit: string };
export type DemoHopper = { id: string; name: string; articleCode: string; boardCode: string; active: boolean };
export type DemoOrderLine = { code: string; quantity: number; unit: string; note: string | null };
export type DemoOrder = { number: string; deliveryDate: string; legalName: string; displayName: string | null; lines: DemoOrderLine[] };

export const SHORT_NAME_MAX = 20;
export const DEMO_ENDPOINT = "https://suitefficio.com/api/public/tramogge/prossimo-ordine";

export const DEMO_ARTICLES: DemoArticle[] = [
  { code: "0101", description: "PATATE", saleUnit: "kg" },
  { code: "0102", description: "CIPOLLE", saleUnit: "kg" },
  { code: "0103", description: "MELANZANE", saleUnit: "kg" },
  { code: "0104", description: "ZUCCHINE", saleUnit: "kg" },
  { code: "0105", description: "POMODORI", saleUnit: "kg" },
];

export const DEMO_HOPPERS: DemoHopper[] = [
  { id: "h1", name: "Patate (lampadina gialla)", articleCode: "0101", boardCode: "T1", active: true },
  { id: "h2", name: "Cipolle (lampadina rossa)", articleCode: "0102", boardCode: "T2", active: true },
  { id: "h3", name: "Melanzane (lampadina blu)", articleCode: "0103", boardCode: "T3", active: true },
];

export const DEMO_ORDER: DemoOrder = {
  number: "ORD-2026-0412",
  deliveryDate: "2026-12-04",
  legalName: "TRATTORIA DEL BUON RICORDO DI ROSSI MARIO E FIGLI SNC",
  displayName: null,
  lines: [
    { code: "0101", quantity: 10, unit: "kg", note: null },
    { code: "0102", quantity: 5, unit: "kg", note: "piccole" },
    { code: "0103", quantity: 2, unit: "ct", note: null },
    { code: "0104", quantity: 3, unit: "kg", note: null },
  ],
};

export const MANUAL_NO_HOPPER = "nessuna tramoggia attiva per questo articolo";
export const MANUAL_UNIT = "riga a numero su articolo venduto al chilo";

/** Forma breve per display: nome breve se presente, altrimenti ragione sociale tagliata a 20 caratteri. */
export function shortCustomerName(legalName: string, displayName?: string | null) {
  const base = (displayName ?? "").trim() || legalName.trim();
  return base.length <= SHORT_NAME_MAX ? base : base.slice(0, SHORT_NAME_MAX).trimEnd();
}

/** Tramoggia della riga oppure motivo «manuale»; la nota non viene mai interpretata. */
export function resolveLine(line: DemoOrderLine, hoppers: DemoHopper[], articles: DemoArticle[]) {
  const article = articles.find((a) => a.code === line.code);
  const hopper = hoppers.find((h) => h.active && h.articleCode === line.code);
  if (!hopper) return { hopper: null, manual: MANUAL_NO_HOPPER };
  if (!article || article.saleUnit.toLowerCase() !== line.unit.toLowerCase()) return { hopper: null, manual: MANUAL_UNIT };
  return { hopper, manual: null };
}

/** Esempio di risposta della porta di lettura: solo i campi ammessi, mai prezzi o dati interni. */
export function buildSampleResponse(order: DemoOrder, hoppers: DemoHopper[], articles: DemoArticle[]) {
  const lines = order.lines.map((line) => {
    const { hopper, manual } = resolveLine(line, hoppers, articles);
    return {
      codice: line.code,
      descrizione: articles.find((a) => a.code === line.code)?.description ?? "",
      quantita: line.quantity,
      unita: line.unit,
      nota: line.note,
      tramoggia: hopper ? { codice_scheda: hopper.boardCode, nome: hopper.name } : null,
      manuale: manual,
    };
  });
  if (!lines.some((l) => l.tramoggia)) return { ordine: null, messaggio: "Nessun ordine da preparare" };
  return {
    ordine: { numero: order.number, consegna: order.deliveryDate },
    cliente: { ragione_sociale: order.legalName, breve: shortCustomerName(order.legalName, order.displayName) },
    righe: lines,
  };
}
