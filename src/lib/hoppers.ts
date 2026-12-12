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
export const HOPPER_COMMAND_ENDPOINT_PATH = "/api/public/tramogge/comando";
export const HOPPER_TEST_DEFAULT_QUANTITY = 10;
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

/** Situazione di attesa come la restituisce il database (hopper_station_overview). */
export type StationOverviewData = {
  toPrepare: number;
  inProgress: number;
  preparedToday: number;
  lastOrder: { id: string; number: string | null; legalName: string; displayName: string | null; receivedAt: string; receivedLocal: string } | null;
  serverNow: string;
  serverLocal: string;
};

/**
 * Campi aggiunti per la schermata di attesa: sempre presenti, con o senza ordine aperto.
 * La scheda suona una volta quando «ultimo_ordine.ricevuto_alle» supera quello che ricorda; le lampadine non dipendono da qui.
 */
export type StationOverviewFields = {
  ora_server: string | null;
  ora_locale: string | null;
  situazione: {
    ordini_da_preparare: number;
    ordini_in_lavorazione: number;
    ordini_preparati_oggi: number;
    ultimo_ordine: { id: string; numero: string | null; cliente: string; cliente_breve: string; ricevuto_alle: string; ricevuto_locale: string } | null;
  } | null;
};

export function buildStationOverview(overview: StationOverviewData | null | undefined): StationOverviewFields {
  if (!overview) return { ora_server: null, ora_locale: null, situazione: null };
  const last = overview.lastOrder;
  return {
    ora_server: overview.serverNow,
    ora_locale: overview.serverLocal,
    situazione: {
      ordini_da_preparare: overview.toPrepare,
      ordini_in_lavorazione: overview.inProgress,
      ordini_preparati_oggi: overview.preparedToday,
      ultimo_ordine: last
        ? {
            id: last.id,
            numero: last.number,
            cliente: last.legalName,
            cliente_breve: shortCustomerName(last.legalName, last.displayName),
            ricevuto_alle: last.receivedAt,
            ricevuto_locale: last.receivedLocal,
          }
        : null,
    },
  };
}

/**
 * Risposta della porta per postazione: i campi di buildHopperResponse restano identici,
 * in più postazione, ordine.assegnazione / aperto_alle, righe[].da_preparare, tramogge[] e riepilogo.
 * Elenco fisso: mai prezzi né dati interni. «accesa» arriva già calcolata dal database.
 */
export function buildStationPortResponse(data: StationPortData | null, overview?: StationOverviewData | null) {
  const attesa = buildStationOverview(overview);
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
      ora_server: attesa.ora_server,
      ora_locale: attesa.ora_locale,
      situazione: attesa.situazione,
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
    ora_server: attesa.ora_server,
    ora_locale: attesa.ora_locale,
    situazione: attesa.situazione,
  };
}

/** Stato della scheda dalla sua ultima lettura. */
export function boardConnection(lastReadAt: string | null | undefined, now: number = Date.now()) {
  if (!lastReadAt) return { online: false, label: "Scheda mai collegata" };
  const seconds = Math.max(0, Math.round((now - new Date(lastReadAt).getTime()) / 1000));
  if (seconds <= STATION_BOARD_ONLINE_SECONDS) return { online: true, label: "Scheda collegata" };
  return { online: false, label: seconds < 3600 ? `Ultima lettura ${Math.max(1, Math.round(seconds / 60))} min fa` : `Ultima lettura ${new Date(lastReadAt).toLocaleString("it-IT")}` };
}

/** Comando di prova letto dal database (hopper_test_command_for_key): luce e suono, nessun legame con gli ordini. */
export type HopperTestCommand = { id: string; boardCode: string; name: string; quantity: number; unit: string; durationMs: number };

/** Risposta della porta dei comandi di prova: elenco fisso dei campi, null quando non c'è un comando non scaduto. */
export function buildHopperCommandResponse(command: HopperTestCommand | null | undefined) {
  if (!command) return { comando: null };
  return {
    comando: {
      id: command.id,
      codice_scheda: command.boardCode,
      nome: command.name,
      quantita: Number(command.quantity),
      unita: command.unit,
      durata_ms: command.durationMs,
    },
  };
}

/** Quantità scritta nel banco di prova: virgola o punto, maggiore di zero; altrimenti null. */
export function parseTestQuantity(text: string) {
  const value = Number(text.trim().replace(",", "."));
  return Number.isFinite(value) && value > 0 && value <= 100000 ? value : null;
}

const FRUIT_ICONS: Array<[string, string]> = [
  ["limon", "🍋"], ["cipoll", "🧅"], ["agli", "🧄"], ["kiwi", "🥝"], ["aranc", "🍊"], ["melanz", "🍆"], ["melon", "🍈"],
  ["mela", "🍎"], ["mele", "🍎"], ["patat", "🥔"], ["pomodor", "🍅"], ["banan", "🍌"], ["carot", "🥕"], ["zucchin", "🥒"], ["pera", "🍐"], ["pere", "🍐"],
];

/** Icona del frutto ricavata dal nome (tramoggia o articolo); una cassetta generica se non riconosciuto. */
export function hopperFruitIcon(...names: Array<string | null | undefined>) {
  const text = names.filter(Boolean).join(" ").toLowerCase();
  return FRUIT_ICONS.find(([key]) => text.includes(key))?.[1] ?? "📦";
}
