/**
 * Mockup «Postazioni delle tramogge»: solo dati finti e regole pure.
 * Nessuna tabella, funzione, chiave o porta reale; le regole vere di oggi restano in hoppers.ts.
 *
 * Regola: il preparatore sceglie la postazione dal proprio dispositivo (scelta temporanea, vale finché non la lascia);
 * la scheda mostra un ordine solo finché quell'ordine è aperto sullo schermo di chi tiene la postazione.
 */
import { DEMO_ARTICLES, MANUAL_NO_HOPPER, MANUAL_UNIT, type DemoArticle } from "./hopper-demo-data";
import { shortCustomerName } from "./hoppers";

export type StationUser = { id: string; name: string; admin: boolean };
export type StationHopper = { boardCode: string; name: string; articleCode: string };
export type Station = { id: string; name: string; active: boolean; lastSeenSecondsAgo: number | null; hoppers: StationHopper[] };
export type StationLine = { id: string; code: string; quantity: number; unit: string; note: string | null; done: boolean };
export type StationOrder = {
  id: string;
  number: string;
  deliveryDate: string | null;
  legalName: string;
  takenBy: string | null;
  daneaExported: boolean;
  ready: boolean;
  lines: StationLine[];
};
/** Chi tiene la postazione. orderId = ordine sul display; assignment cambia a ogni nuovo arrivo (fa suonare il buzzer). */
export type Session = { stationId: string; userId: string; orderId: string | null; assignment: string | null; openedAt: string | null; silentSeconds: number };
/** Dispositivo del preparatore: postazione scelta, ordine aperto sullo schermo, segnali di presenza attivi o no. */
export type Device = { stationId: string | null; openOrderId: string | null; online: boolean; notice: string | null };
export type StationState = { stations: Station[]; orders: StationOrder[]; sessions: Session[]; devices: Record<string, Device>; counter: number; clock: number };
export type Outcome = { state: StationState; error: string | null };

export const ONLINE_WITHIN_SECONDS = 30;
export const HEARTBEAT_SECONDS = 15;
export const SESSION_TIMEOUT_SECONDS = 120;

export const DEMO_USERS: StationUser[] = [
  { id: "u1", name: "Mario", admin: false },
  { id: "u2", name: "Lucia", admin: false },
  { id: "u3", name: "Andrea", admin: true },
];

export const STATION_ARTICLES: DemoArticle[] = [
  { code: "0250", description: "LIMONI SPAGNA", saleUnit: "kg" },
  { code: "0206", description: "CIPOLLE ORO IT", saleUnit: "kg" },
  { code: "0225", description: "AGLIO SPAGNA", saleUnit: "kg" },
  { code: "0320", description: "KIWI EST CL", saleUnit: "kg" },
  ...DEMO_ARTICLES,
];

const line = (id: string, code: string, quantity: number, unit: string, note: string | null = null): StationLine => ({ id, code, quantity, unit, note, done: false });
const EMPTY_DEVICE: Device = { stationId: null, openOrderId: null, online: true, notice: null };
const CLOCK_START = Date.UTC(2026, 11, 4, 5, 10, 0);
const isoAt = (clock: number) => new Date(CLOCK_START + clock * 1000).toISOString();

export function initialStationState(): StationState {
  return {
    counter: 0,
    clock: 0,
    sessions: [],
    devices: {},
    stations: [
      {
        id: "s1", name: "Postazione 1", active: true, lastSeenSecondsAgo: 4,
        hoppers: [
          { boardCode: "T1", name: "Limoni", articleCode: "0250" },
          { boardCode: "T2", name: "Cipolle", articleCode: "0206" },
          { boardCode: "T3", name: "Aglio", articleCode: "0225" },
          { boardCode: "T4", name: "Kiwi", articleCode: "0320" },
        ],
      },
      { id: "s2", name: "Postazione 2", active: true, lastSeenSecondsAgo: 9, hoppers: [{ boardCode: "T1", name: "Patate", articleCode: "0101" }, { boardCode: "T2", name: "Cipolle", articleCode: "0206" }] },
      { id: "s3", name: "Postazione 3", active: false, lastSeenSecondsAgo: null, hoppers: [] },
    ],
    orders: [
      // Due righe sulla stessa tramoggia (T1): la lampadina resta accesa finché non sono confermate entrambe.
      { id: "o1", number: "ORD-2026-0412", deliveryDate: "2026-12-04", legalName: "TRATTORIA DEL BUON RICORDO DI ROSSI MARIO E FIGLI SNC", takenBy: "u1", daneaExported: false, ready: false,
        lines: [line("o1-1", "0250", 10, "kg"), line("o1-2", "0206", 5, "kg", "piccole"), line("o1-5", "0250", 4, "kg", "verdi"), line("o1-3", "0320", 2, "ct"), line("o1-4", "0104", 3, "kg")] },
      { id: "o2", number: "ORD-2026-0413", deliveryDate: "2026-12-04", legalName: "BAR CENTRALE SRL", takenBy: "u2", daneaExported: false, ready: false,
        lines: [line("o2-1", "0225", 2, "kg"), line("o2-2", "0250", 4, "kg")] },
      { id: "o3", number: "ORD-2026-0414", deliveryDate: "2026-12-05", legalName: "PIZZERIA DA GINO SAS", takenBy: null, daneaExported: false, ready: false,
        lines: [line("o3-1", "0206", 8, "kg"), line("o3-2", "0105", 6, "kg")] },
      { id: "o4", number: "ORD-2026-0415", deliveryDate: "2026-12-04", legalName: "OSTERIA LA PERGOLA", takenBy: "u2", daneaExported: false, ready: false,
        lines: [line("o4-1", "0104", 5, "kg"), line("o4-2", "0113", 3, "kg")] },
      { id: "o5", number: "ORD-2026-0416", deliveryDate: "2026-12-04", legalName: "HOTEL BELVEDERE SPA", takenBy: "u1", daneaExported: true, ready: false,
        lines: [line("o5-1", "0250", 6, "kg")] },
      { id: "o6", number: "ORD-2026-0417", deliveryDate: "2026-12-05", legalName: "MENSA SAN PAOLO", takenBy: null, daneaExported: false, ready: false,
        lines: [line("o6-1", "0320", 5, "kg")] },
    ],
  };
}

export const userName = (id: string | null) => DEMO_USERS.find((u) => u.id === id)?.name ?? "nessuno";
export const articleOf = (code: string) => STATION_ARTICLES.find((a) => a.code === code);
export const deviceOf = (state: StationState, userId: string): Device => state.devices[userId] ?? EMPTY_DEVICE;
export const sessionOfStation = (state: StationState, stationId: string) => state.sessions.find((s) => s.stationId === stationId) ?? null;
export const sessionOfUser = (state: StationState, userId: string) => state.sessions.find((s) => s.userId === userId) ?? null;
const stationOf = (state: StationState, id: string | null) => state.stations.find((s) => s.id === id);
const fail = (state: StationState, error: string): Outcome => ({ state, error });
const done = (state: StationState): Outcome => ({ state: settle(state), error: null });
const withDevice = (state: StationState, userId: string, patch: Partial<Device>): StationState =>
  ({ ...state, devices: { ...state.devices, [userId]: { ...deviceOf(state, userId), ...patch } } });
const newSession = (stationId: string, userId: string): Session => ({ stationId, userId, orderId: null, assignment: null, openedAt: null, silentSeconds: 0 });

/** Stessa regola di oggi: tramoggia della postazione per l'articolo, «manuale» se manca o se l'unità è diversa. */
export function lineHopper(row: StationLine, station: Station | undefined) {
  const hopper = station?.hoppers.find((h) => h.articleCode === row.code) ?? null;
  if (!hopper) return { hopper: null, manual: MANUAL_NO_HOPPER };
  const article = articleOf(row.code);
  if (!article || article.saleUnit.toLowerCase() !== row.unit.toLowerCase()) return { hopper: null, manual: MANUAL_UNIT };
  return { hopper, manual: null };
}

/** Righe su tramoggia ancora da preparare. */
export function remainingHopperLines(order: StationOrder, station: Station | undefined) {
  return order.lines.filter((l) => !l.done && lineHopper(l, station).hopper).length;
}

/** Una lampadina resta accesa finché sulla sua tramoggia c'è almeno una riga da preparare. */
export function hopperLit(order: StationOrder | undefined, station: Station, boardCode: string) {
  return Boolean(order?.lines.some((l) => !l.done && lineHopper(l, station).hopper?.boardCode === boardCode));
}

/** Motivo per cui l'ordine aperto non va sulla postazione di chi lo guarda, oppure null. */
export function orderBlock(order: StationOrder, station: Station, userId: string) {
  if (order.takenBy !== userId) return order.takenBy ? `Preso da ${userName(order.takenBy)}: puoi solo guardarlo.` : "Ordine non preso.";
  if (order.ready) return "Ordine già «Pronto»: le tramogge non servono più.";
  if (order.daneaExported) return "Ordine scaricato da Danea: le tramogge non si usano.";
  if (remainingHopperLines(order, station) > 0) return null;
  return order.lines.some((l) => lineHopper(l, station).hopper) ? "Articoli su tramoggia finiti: la postazione è tornata in attesa." : "Nessun articolo sulle tramogge: si prepara a mano.";
}

/**
 * Riallinea le postazioni dopo ogni azione: ogni postazione mostra l'ordine aperto sul dispositivo di chi la tiene,
 * se valido; altrimenti torna in attesa. Un nuovo arrivo (anche un rientro) riceve una nuova «assegnazione».
 * Non segna mai un ordine come «Pronto» e non tocca chi tiene la postazione.
 */
export function settle(state: StationState): StationState {
  let counter = state.counter;
  const sessions = state.sessions.map((s) => {
    const station = stationOf(state, s.stationId);
    const order = state.orders.find((o) => o.id === deviceOf(state, s.userId).openOrderId);
    const wanted = station?.active && order && !orderBlock(order, station, s.userId) ? order.id : null;
    if (wanted === s.orderId) return s;
    if (!wanted) return { ...s, orderId: null, assignment: null, openedAt: null };
    counter += 1;
    return { ...s, orderId: wanted, assignment: `a-${counter}`, openedAt: isoAt(state.clock) };
  });
  return { ...state, sessions, counter };
}

/** Scelta della postazione dal dispositivo: vale finché non la si lascia. Una postazione in uso non si prende. */
export function chooseStation(state: StationState, stationId: string, user: StationUser): Outcome {
  const station = stationOf(state, stationId);
  if (!station) return fail(state, "Postazione non trovata.");
  if (!station.active) return fail(state, "Postazione disattivata.");
  const holder = sessionOfStation(state, stationId);
  if (holder && holder.userId !== user.id) return fail(state, `${station.name} è in uso da ${userName(holder.userId)}.`);
  if (holder) return done(state);
  const sessions = [...state.sessions.filter((s) => s.userId !== user.id), newSession(stationId, user.id)];
  return done(withDevice({ ...state, sessions }, user.id, { stationId, notice: null }));
}

/** «Lascia postazione»: la scheda torna in attesa e un altro preparatore può sceglierla. */
export function leaveStation(state: StationState, user: StationUser): Outcome {
  return done(withDevice({ ...state, sessions: state.sessions.filter((s) => s.userId !== user.id) }, user.id, { stationId: null, notice: null }));
}

/** «Libera postazione»: solo amministratore. Chi la teneva deve sceglierla di nuovo: non la riprende da solo. */
export function adminFreeStation(state: StationState, stationId: string, user: StationUser): Outcome {
  if (!user.admin) return fail(state, "Solo un amministratore può liberare la postazione.");
  const station = stationOf(state, stationId);
  const holder = sessionOfStation(state, stationId);
  if (!station || !holder) return fail(state, "Postazione già libera.");
  const freed = { ...state, sessions: state.sessions.filter((s) => s.stationId !== stationId) };
  return done(withDevice(freed, holder.userId, { stationId: null, notice: `${station.name} è stata liberata dall'amministratore: sceglila di nuovo per usarla.` }));
}

/** Entrare in un ordine: se è «Da preparare» lo si prende (come oggi); se si tiene una postazione, la scheda lo riceve da sola. */
export function enterOrder(state: StationState, orderId: string, user: StationUser): Outcome {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return fail(state, "Ordine non trovato.");
  const taken = !order.takenBy && !order.ready ? patchOrder(state, orderId, (o) => ({ ...o, takenBy: user.id })) : state;
  return done(withDevice(taken, user.id, { openOrderId: orderId }));
}

/** Tornare alla lista: la scheda torna in attesa, la postazione resta al preparatore e l'ordine resta suo. */
export function exitOrder(state: StationState, user: StationUser): Outcome {
  return done(withDevice(state, user.id, { openOrderId: null }));
}

/**
 * Browser chiuso o rete persa (online = false): i segnali di presenza si fermano.
 * Al ritorno il dispositivo riprende la postazione scelta solo se è ancora libera.
 */
export function setDeviceOnline(state: StationState, userId: string, online: boolean): Outcome {
  const device = deviceOf(state, userId);
  if (!online) return done(withDevice(state, userId, { online: false }));
  let next = withDevice({ ...state, sessions: state.sessions.map((s) => (s.userId === userId ? { ...s, silentSeconds: 0 } : s)) }, userId, { online: true });
  if (!device.stationId || sessionOfUser(next, userId)) return done(next);
  const station = stationOf(next, device.stationId);
  const holder = sessionOfStation(next, device.stationId);
  if (!station || !station.active || holder) {
    const why = holder ? `ora è in uso da ${userName(holder.userId)}` : "non è più disponibile";
    return done(withDevice(next, userId, { stationId: null, notice: `${station?.name ?? "La postazione"} ${why}: scegli un'altra postazione.` }));
  }
  next = { ...next, sessions: [...next.sessions, newSession(station.id, userId)] };
  return done(withDevice(next, userId, { notice: null }));
}

/** Passa il tempo: una postazione senza segnali per 2 minuti si libera da sola (nella realtà: a ogni lettura della scheda). */
export function advanceTime(state: StationState, seconds: number): Outcome {
  let next: StationState = { ...state, clock: state.clock + seconds };
  const sessions: Session[] = [];
  for (const s of state.sessions) {
    if (deviceOf(state, s.userId).online) { sessions.push(s); continue; }
    const silentSeconds = s.silentSeconds + seconds;
    if (silentSeconds < SESSION_TIMEOUT_SECONDS) { sessions.push({ ...s, silentSeconds }); continue; }
    next = withDevice(next, s.userId, { notice: `Nessun segnale da 2 minuti: ${stationOf(state, s.stationId)?.name ?? "la postazione"} è stata liberata.` });
  }
  return done({ ...next, sessions });
}

function ownOrder(state: StationState, orderId: string, user: StationUser, adminAllowed: boolean) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return "Ordine non trovato.";
  if (order.takenBy !== user.id && !(adminAllowed && user.admin)) return `Preso da ${userName(order.takenBy)}.`;
  return null;
}
function patchOrder(state: StationState, orderId: string, patch: (o: StationOrder) => StationOrder): StationState {
  return { ...state, orders: state.orders.map((o) => (o.id === orderId ? patch(o) : o)) };
}

/** Conferma di un articolo in Preparazione: la lampadina si spegne solo se sulla tramoggia non restano altre righe. */
export function confirmLine(state: StationState, orderId: string, lineId: string, user: StationUser): Outcome {
  const block = ownOrder(state, orderId, user, false);
  if (block) return fail(state, block);
  return done(patchOrder(state, orderId, (o) => ({ ...o, lines: o.lines.map((l) => (l.id === lineId ? { ...l, done: true } : l)) })));
}

export function markReady(state: StationState, orderId: string, user: StationUser): Outcome {
  const block = ownOrder(state, orderId, user, false);
  return block ? fail(state, block) : done(patchOrder(state, orderId, (o) => ({ ...o, ready: true })));
}

/** Rilascio: l'ordine torna «Da preparare» e si chiude sugli schermi che lo avevano aperto. */
export function releaseOrder(state: StationState, orderId: string, user: StationUser): Outcome {
  const block = ownOrder(state, orderId, user, true);
  if (block) return fail(state, block);
  const devices = Object.fromEntries(Object.entries(state.devices).map(([id, d]) => [id, d.openOrderId === orderId ? { ...d, openOrderId: null } : d]));
  return done(patchOrder({ ...state, devices }, orderId, (o) => ({ ...o, takenBy: null })));
}

/** Una postazione in uso non si disattiva: prima va lasciata o liberata. */
export function setStationActive(state: StationState, stationId: string, active: boolean): Outcome {
  const holder = sessionOfStation(state, stationId);
  if (!active && holder) return fail(state, `Postazione in uso da ${userName(holder.userId)}: prima va liberata.`);
  return done({ ...state, stations: state.stations.map((s) => (s.id === stationId ? { ...s, active } : s)) });
}

export function saveStation(state: StationState, id: string | null, rawName: string): Outcome {
  const name = rawName.trim();
  if (!name) return fail(state, "Scrivi il nome della postazione.");
  if (state.stations.some((s) => s.id !== id && s.name.toLowerCase() === name.toLowerCase())) return fail(state, "Esiste già una postazione con questo nome.");
  if (id) return done({ ...state, stations: state.stations.map((s) => (s.id === id ? { ...s, name } : s)) });
  const counter = state.counter + 1;
  return done({ ...state, counter, stations: [...state.stations, { id: `s-${counter}`, name, active: true, lastSeenSecondsAgo: null, hoppers: [] }] });
}

export function setHopperArticle(state: StationState, stationId: string, boardCode: string, articleCode: string): Outcome {
  const station = stationOf(state, stationId);
  if (!station || !articleOf(articleCode)) return fail(state, "Postazione o articolo non trovati.");
  if (station.hoppers.some((h) => h.boardCode !== boardCode && h.articleCode === articleCode)) return fail(state, "Articolo già associato a un'altra tramoggia della postazione.");
  const hoppers = station.hoppers.map((h) => (h.boardCode === boardCode ? { ...h, articleCode } : h));
  return done({ ...state, stations: state.stations.map((s) => (s.id === stationId ? { ...s, hoppers } : s)) });
}

/** Stato di collegamento della scheda: ricavato dall'ultima lettura, senza scrivere nulla in più. */
export function connectionOf(station: Station) {
  const s = station.lastSeenSecondsAgo;
  if (s === null) return { online: false, label: "Mai collegata" };
  if (s <= ONLINE_WITHIN_SECONDS) return { online: true, label: `Ultima lettura ${s} s fa` };
  return { online: false, label: `Ultima lettura ${Math.max(1, Math.round(s / 60))} min fa` };
}

/** Proposta della nuova risposta della porta: campi di oggi invariati, più postazione, assegnazione, da_preparare, tramogge e riepilogo. */
export function buildStationResponse(state: StationState, stationId: string) {
  const station = stationOf(state, stationId);
  const session = sessionOfStation(state, stationId);
  const order = session?.orderId ? state.orders.find((o) => o.id === session.orderId) : undefined;
  const postazione = { id: stationId, nome: station?.name ?? "", preparatore: session ? userName(session.userId) : null };
  const tramogge = (station?.hoppers ?? []).map((h) => ({ codice_scheda: h.boardCode, nome: h.name, accesa: station ? hopperLit(order, station, h.boardCode) : false }));
  if (!station || !session || !order) {
    return { postazione, ordine: null, messaggio: "In attesa di un ordine", cliente: null, righe: [], tramogge, riepilogo: { tramogge_da_preparare: 0, manuali_da_preparare: 0 } };
  }
  const righe = order.lines.map((l) => {
    const { hopper, manual } = lineHopper(l, station);
    return {
      codice: l.code,
      descrizione: articleOf(l.code)?.description ?? "",
      quantita: l.quantity,
      unita: l.unit,
      nota: l.note,
      tramoggia: hopper ? { codice_scheda: hopper.boardCode, nome: hopper.name } : null,
      manuale: manual,
      da_preparare: !l.done,
    };
  });
  return {
    postazione,
    ordine: { id: order.id, numero: order.number, consegna: order.deliveryDate, assegnazione: session.assignment ?? "", aperto_alle: session.openedAt },
    cliente: { ragione_sociale: order.legalName, breve: shortCustomerName(order.legalName) },
    righe,
    tramogge,
    riepilogo: {
      tramogge_da_preparare: righe.filter((r) => r.tramoggia && r.da_preparare).length,
      manuali_da_preparare: righe.filter((r) => !r.tramoggia && r.da_preparare).length,
    },
  };
}
export type StationResponse = ReturnType<typeof buildStationResponse>;

/**
 * Regola per la scheda: il buzzer parte solo quando «ordine.assegnazione» è diversa dall'ultima già annunciata
 * e c'è almeno un articolo su tramoggia da preparare. Le letture successive dello stesso ordine non lo riattivano.
 */
export function buzzerRings(lastAnnounced: string | null, response: StationResponse) {
  return response.ordine !== null && response.ordine.assegnazione !== lastAnnounced && response.riepilogo.tramogge_da_preparare > 0;
}
