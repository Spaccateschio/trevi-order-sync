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

/** Catalogo finto: nella versione reale sono gli articoli `products` dell'azienda venditrice (gli stessi della pagina Prodotti). */
export const DEMO_ARTICLES: DemoArticle[] = [
  { code: "0101", description: "PATATE", saleUnit: "kg" },
  { code: "0102", description: "CIPOLLE", saleUnit: "kg" },
  { code: "0103", description: "MELANZANE", saleUnit: "kg" },
  { code: "0104", description: "ZUCCHINE", saleUnit: "kg" },
  { code: "0105", description: "POMODORI", saleUnit: "kg" },
  { code: "0106", description: "CIPOLLE ROSSE DI TROPEA", saleUnit: "kg" },
  { code: "0107", description: "PATATE NOVELLE", saleUnit: "kg" },
  { code: "0108", description: "PATATE DOLCI", saleUnit: "kg" },
  { code: "0109", description: "POMODORI CILIEGINO", saleUnit: "kg" },
  { code: "0110", description: "POMODORI SAN MARZANO", saleUnit: "kg" },
  { code: "0111", description: "PEPERONI ROSSI", saleUnit: "kg" },
  { code: "0112", description: "PEPERONI GIALLI", saleUnit: "kg" },
  { code: "0113", description: "CAROTE", saleUnit: "kg" },
  { code: "0114", description: "SEDANO", saleUnit: "pz" },
  { code: "0115", description: "FINOCCHI", saleUnit: "kg" },
  { code: "0116", description: "CARCIOFI ROMANESCHI", saleUnit: "pz" },
  { code: "0117", description: "BROCCOLI", saleUnit: "kg" },
  { code: "0118", description: "CAVOLFIORE", saleUnit: "pz" },
  { code: "0119", description: "SPINACI", saleUnit: "kg" },
  { code: "0120", description: "BIETA", saleUnit: "kg" },
  { code: "0121", description: "CICORIA", saleUnit: "kg" },
  { code: "0122", description: "LATTUGA ROMANA", saleUnit: "pz" },
  { code: "0123", description: "RUCOLA", saleUnit: "mz" },
  { code: "0124", description: "RADICCHIO", saleUnit: "kg" },
  { code: "0125", description: "PUNTARELLE", saleUnit: "kg" },
  { code: "0126", description: "AGLIO", saleUnit: "kg" },
  { code: "0127", description: "PREZZEMOLO", saleUnit: "mz" },
  { code: "0128", description: "BASILICO", saleUnit: "mz" },
  { code: "0129", description: "ZUCCA", saleUnit: "kg" },
  { code: "0130", description: "FUNGHI CHAMPIGNON", saleUnit: "kg" },
  { code: "0201", description: "MELE GOLDEN", saleUnit: "kg" },
  { code: "0202", description: "MELE FUJI", saleUnit: "kg" },
  { code: "0203", description: "PERE ABATE", saleUnit: "kg" },
  { code: "0204", description: "ARANCE TAROCCO", saleUnit: "kg" },
  { code: "0205", description: "LIMONI", saleUnit: "kg" },
  { code: "0206", description: "CLEMENTINE", saleUnit: "kg" },
  { code: "0207", description: "BANANE", saleUnit: "kg" },
  { code: "0208", description: "KIWI", saleUnit: "kg" },
  { code: "0209", description: "UVA BIANCA", saleUnit: "kg" },
  { code: "0210", description: "FRAGOLE", saleUnit: "ct" },
  { code: "0211", description: "PESCHE GIALLE", saleUnit: "kg" },
  { code: "0212", description: "ALBICOCCHE", saleUnit: "kg" },
  { code: "0213", description: "ANGURIA", saleUnit: "pz" },
  { code: "0214", description: "MELONE", saleUnit: "pz" },
  { code: "0215", description: "ANANAS", saleUnit: "pz" },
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

const COMPANY_FORMS = new Set(["SRL", "SRLS", "SNC", "SAS", "SPA", "SS", "SAPA", "SCARL", "SOCCOOP"]);
const DANGLING = new Set(["DI", "E", "&", "DEL", "DELLA", "DEI", "C"]);
const plain = (word: string) => word.replace(/[.,]/g, "").toUpperCase();

/** Ricerca articoli: codice o parte della descrizione, senza distinguere maiuscole e minuscole. */
export function searchArticles(articles: DemoArticle[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return articles;
  return articles.filter((a) => a.code.toLowerCase().includes(q) || a.description.toLowerCase().includes(q));
}

/**
 * Forma breve per display: nome breve se presente; altrimenti ragione sociale senza forma societaria
 * (SRL, SNC, SAS, SPA, SRLS…) e senza «E FIGLI» in coda, tagliata a 20 caratteri all'ultima parola intera.
 */
export function shortCustomerName(legalName: string, displayName?: string | null) {
  const words = ((displayName ?? "").trim() || legalName.trim()).split(/\s+/).filter(Boolean);
  const dropTail = () => {
    for (;;) {
      const last = plain(words[words.length - 1] ?? "");
      if (words.length > 1 && (COMPANY_FORMS.has(last) || DANGLING.has(last))) words.pop();
      else if (words.length > 2 && last === "FIGLI" && ["E", "&"].includes(plain(words[words.length - 2] ?? ""))) words.splice(-2, 2);
      else return;
    }
  };
  dropTail();
  while (words.length > 1 && words.join(" ").length > SHORT_NAME_MAX) words.pop();
  dropTail();
  return words.join(" ").slice(0, SHORT_NAME_MAX).trimEnd();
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
