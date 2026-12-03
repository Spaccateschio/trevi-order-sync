/**
 * Tramogge: regole pure condivise da pagina, lampadina in Hub e porta di lettura.
 * L'abbinamento riga d'ordine → tramoggia è deciso solo dal database (_hopper_item_matches):
 * qui si formatta soltanto, senza mai interpretare le note.
 */
export const SHORT_NAME_MAX = 20;
export const HOPPER_RATE_PER_MINUTE = 60;
export const HOPPER_FAIL_LIMIT = 10;
export const HOPPER_FAIL_WINDOW_MINUTES = 10;
export const HOPPER_ENDPOINT_PATH = "/api/public/tramogge/prossimo-ordine";
export const HOPPER_KEY_PATTERN = /^trm_[a-f0-9]{12}_[A-Za-z0-9]{40}$/;

export const HOPPER_MANUAL_LABEL: Record<string, string> = {
  nessuna_tramoggia: "nessuna tramoggia attiva per questo articolo",
  unita_diversa: "unità diversa da quella di vendita dell'articolo",
};

const COMPANY_FORMS = new Set(["SRL", "SRLS", "SNC", "SAS", "SPA", "SS", "SAPA", "SCARL", "SOCCOOP"]);
const DANGLING = new Set(["DI", "E", "&", "DEL", "DELLA", "DEI", "C"]);
const plain = (word: string) => word.replace(/[.,]/g, "").toUpperCase();

/** Ricerca articoli: codice o parte della descrizione, senza distinguere maiuscole e minuscole. */
export function searchArticles<T extends { code: string | null; description: string | null }>(articles: T[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return articles;
  return articles.filter((a) => (a.code ?? "").toLowerCase().includes(q) || (a.description ?? "").toLowerCase().includes(q));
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

/** Riga come la restituisce il database (hopper_next_order). */
export type HopperOrderLine = {
  itemId: string;
  code: string | null;
  description: string | null;
  quantity: number | null;
  unit: string | null;
  note: string | null;
  boardCode: string | null;
  hopperName: string | null;
  manualReason: string | null;
};
export type HopperOrder = {
  id: string;
  number: string | null;
  deliveryDate: string | null;
  legalName: string;
  displayName: string | null;
  lines: HopperOrderLine[];
};

/** Una riga accende la lampadina solo con tramoggia attiva e nessun motivo «manuale». */
export function hopperLit(row: { boardCode: string | null; manualReason: string | null }) {
  return Boolean(row.boardCode) && !row.manualReason;
}

/**
 * Risposta della porta di lettura: elenco fisso dei campi ammessi.
 * Mai prezzi, trasportatore, giro, incassi o dati interni: un campo nuovo non può uscire per errore.
 */
export function buildHopperResponse(order: HopperOrder | null) {
  if (!order) return { ordine: null, messaggio: "Nessun ordine da preparare" };
  return {
    ordine: { id: order.id, numero: order.number, consegna: order.deliveryDate },
    cliente: { ragione_sociale: order.legalName, breve: shortCustomerName(order.legalName, order.displayName) },
    righe: order.lines.map((line) => ({
      codice: line.code,
      descrizione: line.description,
      quantita: line.quantity,
      unita: line.unit,
      nota: line.note,
      tramoggia: hopperLit(line) ? { codice_scheda: line.boardCode, nome: line.hopperName } : null,
      manuale: hopperLit(line) ? null : (HOPPER_MANUAL_LABEL[line.manualReason ?? "nessuna_tramoggia"] ?? "da preparare a mano"),
    })),
  };
}

/** Chiave dalla richiesta: intestazione Authorization «Bearer …» oppure X-Tramogge-Key. Mai dall'indirizzo. */
export function readHopperKey(headers: { get(name: string): string | null }) {
  const bearer = headers.get("authorization");
  const raw = bearer && /^bearer\s+/i.test(bearer) ? bearer.replace(/^bearer\s+/i, "") : headers.get("x-tramogge-key");
  const key = (raw ?? "").trim();
  return HOPPER_KEY_PATTERN.test(key) ? key : null;
}

/** Prefisso che identifica la chiave senza rivelarla (es. «trm_1a2b3c4d5e6f»). */
export function hopperKeyPrefix(key: string) {
  return key.slice(0, 16);
}
