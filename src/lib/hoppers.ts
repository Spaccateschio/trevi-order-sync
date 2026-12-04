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

/** Postazioni: segnale del dispositivo ogni 15 s, postazione libera dopo 2 minuti di silenzio, scheda «collegata» se ha letto da poco. */
export const STATION_SIGNAL_SECONDS = 15;
export const STATION_TIMEOUT_SECONDS = 120;
export const STATION_BOARD_ONLINE_SECONDS = 45;

/** Dati della postazione come li restituisce il database (hopper_station_order). */
export type StationPortData = {
  station: { id: string; name: string; holder: string | null };
  order: (Omit<HopperOrder, "lines"> & { assignment: string | null; openedAt: string | null; lines: (HopperOrderLine & { pending: boolean })[] }) | null;
  hoppers: { boardCode: string; name: string; lit: boolean }[];
};

/**
 * Risposta della porta per postazione: i campi di buildHopperResponse restano identici,
 * in più postazione, ordine.assegnazione / aperto_alle, righe[].da_preparare, tramogge[] e riepilogo.
 * Elenco fisso: mai prezzi né dati interni. «accesa» arriva già calcolata dal database.
 */
export function buildStationPortResponse(data: StationPortData | null) {
  const postazione = data ? { id: data.station.id, nome: data.station.name, preparatore: data.station.holder } : null;
  const tramogge = (data?.hoppers ?? []).map((h) => ({ codice_scheda: h.boardCode, nome: h.name, accesa: Boolean(data?.order) && h.lit === true }));
  if (!data || !data.order) {
    return {
      postazione,
      ordine: null,
      messaggio: data ? "In attesa di un ordine" : "Chiave non associata a una postazione",
      cliente: null,
      righe: [],
      tramogge,
      riepilogo: { tramogge_da_preparare: 0, manuali_da_preparare: 0 },
    };
  }
  const base = buildHopperResponse(data.order);
  if (!base.ordine || !base.cliente || !base.righe) throw new Error("Ordine non leggibile");
  const pending = data.order.lines.map((line) => line.pending !== false);
  const righe = base.righe.map((riga, index) => ({ ...riga, da_preparare: pending[index] === true }));
  return {
    postazione,
    ordine: { ...base.ordine, assegnazione: data.order.assignment ?? "", aperto_alle: data.order.openedAt },
    cliente: base.cliente,
    righe,
    tramogge,
    riepilogo: {
      tramogge_da_preparare: righe.filter((r) => r.tramoggia && r.da_preparare).length,
      manuali_da_preparare: righe.filter((r) => !r.tramoggia && r.da_preparare).length,
    },
  };
}

/** Stato della scheda dalla sua ultima lettura. */
export function boardConnection(lastReadAt: string | null | undefined, now: number = Date.now()) {
  if (!lastReadAt) return { online: false, label: "Scheda mai collegata" };
  const seconds = Math.max(0, Math.round((now - new Date(lastReadAt).getTime()) / 1000));
  if (seconds <= STATION_BOARD_ONLINE_SECONDS) return { online: true, label: "Scheda collegata" };
  return { online: false, label: seconds < 3600 ? `Ultima lettura ${Math.max(1, Math.round(seconds / 60))} min fa` : `Ultima lettura ${new Date(lastReadAt).toLocaleString("it-IT")}` };
}
