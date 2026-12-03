/**
 * Mockup «Postazioni e coda delle tramogge»: solo dati finti e regole pure.
 * Nessuna tabella, funzione, chiave o porta reale; le regole vere di oggi restano in hoppers.ts.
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
/** active = ordine sul display della postazione; altrimenti in coda, in ordine di seq. */
export type Assignment = { id: string; stationId: string; orderId: string; sentBy: string; sentAt: string; seq: number; active: boolean };
export type StationState = { stations: Station[]; orders: StationOrder[]; assignments: Assignment[]; autoRelease: boolean; counter: number };
export type Outcome = { state: StationState; error: string | null };

export const ONLINE_WITHIN_SECONDS = 30;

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

export function initialStationState(): StationState {
  return {
    autoRelease: true,
    counter: 0,
    assignments: [],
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
      { id: "s2", name: "Postazione 2", active: false, lastSeenSecondsAgo: null, hoppers: [{ boardCode: "T1", name: "Patate", articleCode: "0101" }] },
    ],
    orders: [
      { id: "o1", number: "ORD-2026-0412", deliveryDate: "2026-12-04", legalName: "TRATTORIA DEL BUON RICORDO DI ROSSI MARIO E FIGLI SNC", takenBy: "u1", daneaExported: false, ready: false,
        lines: [line("o1-1", "0250", 10, "kg"), line("o1-2", "0206", 5, "kg", "piccole"), line("o1-3", "0320", 2, "ct"), line("o1-4", "0104", 3, "kg")] },
      { id: "o2", number: "ORD-2026-0413", deliveryDate: "2026-12-04", legalName: "BAR CENTRALE SRL", takenBy: "u2", daneaExported: false, ready: false,
        lines: [line("o2-1", "0225", 2, "kg"), line("o2-2", "0250", 4, "kg")] },
      { id: "o3", number: "ORD-2026-0414", deliveryDate: "2026-12-05", legalName: "PIZZERIA DA GINO SAS", takenBy: "u1", daneaExported: false, ready: false,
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
const fail = (state: StationState, error: string): Outcome => ({ state, error });
const done = (state: StationState): Outcome => ({ state: settle(state), error: null });

/** Stessa regola di oggi: tramoggia della postazione per l'articolo, «manuale» se manca o se l'unità è diversa. */
export function lineHopper(row: StationLine, station: Station | undefined) {
  const hopper = station?.hoppers.find((h) => h.articleCode === row.code) ?? null;
  if (!hopper) return { hopper: null, manual: MANUAL_NO_HOPPER };
  const article = articleOf(row.code);
  if (!article || article.saleUnit.toLowerCase() !== row.unit.toLowerCase()) return { hopper: null, manual: MANUAL_UNIT };
  return { hopper, manual: null };
}

/** Articoli su tramoggia ancora da preparare: sono le sole lampadine accese. */
export function remainingHopperLines(order: StationOrder, station: Station | undefined) {
  return order.lines.filter((l) => !l.done && lineHopper(l, station).hopper).length;
}

export const activeOf = (state: StationState, stationId: string) => state.assignments.find((a) => a.stationId === stationId && a.active) ?? null;
export const queueOf = (state: StationState, stationId: string) =>
  state.assignments.filter((a) => a.stationId === stationId && !a.active).sort((a, b) => a.seq - b.seq);

function orderValid(state: StationState, order: StationOrder | undefined, station: Station | undefined, needsLines: boolean) {
  if (!order || !station || !order.takenBy || order.ready || order.daneaExported) return false;
  return !needsLines || remainingHopperLines(order, station) > 0;
}

/**
 * Riallinea postazioni e coda dopo ogni azione: l'ordine attivo lascia la postazione quando è «Pronto», rilasciato
 * o (con la liberazione automatica) senza più articoli su tramoggia; poi parte da solo il primo ordine valido in coda.
 * Non segna mai un ordine come «Pronto».
 */
export function settle(state: StationState): StationState {
  let assignments = state.assignments;
  for (const station of state.stations) {
    const order = (id: string) => state.orders.find((o) => o.id === id);
    const active = assignments.find((a) => a.stationId === station.id && a.active);
    if (active && !orderValid(state, order(active.orderId), station, state.autoRelease)) assignments = assignments.filter((a) => a.id !== active.id);
    if (!station.active || assignments.some((a) => a.stationId === station.id && a.active)) continue;
    const queue = assignments.filter((a) => a.stationId === station.id).sort((a, b) => a.seq - b.seq);
    for (const next of queue) {
      if (orderValid(state, order(next.orderId), station, true)) {
        assignments = assignments.map((a) => (a.id === next.id ? { ...a, active: true } : a));
        break;
      }
      assignments = assignments.filter((a) => a.id !== next.id);
    }
  }
  return { ...state, assignments };
}

/** Motivo per cui l'ordine non può essere inviato alla postazione, oppure null. */
export function sendBlock(state: StationState, order: StationOrder, station: Station, user: StationUser) {
  if (!order.takenBy) return "Ordine ancora «Da preparare»: aprilo in Preparazione per prenderlo.";
  if (order.ready) return "Ordine già «Pronto».";
  if (order.daneaExported) return "Ordine scaricato da Danea: le tramogge non si usano.";
  if (order.takenBy !== user.id) return `Preso da ${userName(order.takenBy)}: può inviarlo solo chi l'ha preso.`;
  if (state.assignments.some((a) => a.orderId === order.id)) return "Ordine già inviato alle tramogge.";
  if (!station.active) return "Postazione disattivata.";
  if (remainingHopperLines(order, station) === 0) return "Nessun articolo sulle tramogge: si prepara a mano.";
  return null;
}

/** «Invia alle tramogge»: parte subito se la postazione è libera, altrimenti va in coda. Non sovrascrive mai l'ordine attivo. */
export function sendToStation(state: StationState, orderId: string, stationId: string, user: StationUser, now: string): Outcome {
  const order = state.orders.find((o) => o.id === orderId);
  const station = state.stations.find((s) => s.id === stationId);
  if (!order || !station) return fail(state, "Ordine o postazione non trovati.");
  const block = sendBlock(state, order, station, user);
  if (block) return fail(state, block);
  const counter = state.counter + 1;
  const assignment: Assignment = { id: `a-${counter}`, stationId, orderId, sentBy: user.id, sentAt: now, seq: counter, active: !activeOf(state, stationId) };
  return done({ ...state, counter, assignments: [...state.assignments, assignment] });
}

/** «Togli dalle tramogge» o dalla coda: solo chi ha inviato l'ordine o un amministratore. */
export function removeFromStation(state: StationState, assignmentId: string, user: StationUser): Outcome {
  const assignment = state.assignments.find((a) => a.id === assignmentId);
  if (!assignment) return fail(state, "Ordine non più sulla postazione.");
  if (!user.admin && assignment.sentBy !== user.id) return fail(state, `Inviato da ${userName(assignment.sentBy)}: può toglierlo solo lui o un amministratore.`);
  return done({ ...state, assignments: state.assignments.filter((a) => a.id !== assignmentId) });
}

/** Priorità in coda: solo l'amministratore; l'ordine attivo non si tocca. */
export function moveInQueue(state: StationState, assignmentId: string, direction: -1 | 1, user: StationUser): Outcome {
  if (!user.admin) return fail(state, "Solo un amministratore può cambiare la priorità.");
  const assignment = state.assignments.find((a) => a.id === assignmentId && !a.active);
  if (!assignment) return fail(state, "Ordine non in coda.");
  const queue = queueOf(state, assignment.stationId);
  const other = queue[queue.findIndex((a) => a.id === assignmentId) + direction];
  if (!other) return fail(state, "Posizione non disponibile.");
  const swap = (a: Assignment) => (a.id === assignment.id ? { ...a, seq: other.seq } : a.id === other.id ? { ...a, seq: assignment.seq } : a);
  return done({ ...state, assignments: state.assignments.map(swap) });
}

function ownOrder(state: StationState, orderId: string, user: StationUser, adminAllowed: boolean) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return "Ordine non trovato.";
  if (order.takenBy !== user.id && !(adminAllowed && user.admin)) return `Preso da ${userName(order.takenBy)}.`;
  return null;
}
const patchOrder = (state: StationState, orderId: string, patch: (o: StationOrder) => StationOrder) =>
  ({ ...state, orders: state.orders.map((o) => (o.id === orderId ? patch(o) : o)) });

/** Conferma di un articolo in Preparazione: spegne solo la sua lampadina. */
export function confirmLine(state: StationState, orderId: string, lineId: string, user: StationUser): Outcome {
  const block = ownOrder(state, orderId, user, false);
  if (block) return fail(state, block);
  return done(patchOrder(state, orderId, (o) => ({ ...o, lines: o.lines.map((l) => (l.id === lineId ? { ...l, done: true } : l)) })));
}

export function markReady(state: StationState, orderId: string, user: StationUser): Outcome {
  const block = ownOrder(state, orderId, user, false);
  return block ? fail(state, block) : done(patchOrder(state, orderId, (o) => ({ ...o, ready: true })));
}

export function releaseOrder(state: StationState, orderId: string, user: StationUser): Outcome {
  const block = ownOrder(state, orderId, user, true);
  return block ? fail(state, block) : done(patchOrder(state, orderId, (o) => ({ ...o, takenBy: null })));
}

/** Una postazione con un ordine attivo o in coda non si disattiva: prima va svuotata. */
export function setStationActive(state: StationState, stationId: string, active: boolean): Outcome {
  if (!active && state.assignments.some((a) => a.stationId === stationId)) return fail(state, "Postazione occupata: togli prima l'ordine attivo e la coda.");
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
  const station = state.stations.find((s) => s.id === stationId);
  if (!station || !articleOf(articleCode)) return fail(state, "Postazione o articolo non trovati.");
  if (station.hoppers.some((h) => h.boardCode !== boardCode && h.articleCode === articleCode)) return fail(state, "Articolo già associato a un'altra tramoggia della postazione.");
  const hoppers = station.hoppers.map((h) => (h.boardCode === boardCode ? { ...h, articleCode } : h));
  return done({ ...state, stations: state.stations.map((s) => (s.id === stationId ? { ...s, hoppers } : s)) });
}

/** Stato di collegamento: ricavato dall'ultima lettura della scheda, senza scrivere nulla in più. */
export function connectionOf(station: Station) {
  const s = station.lastSeenSecondsAgo;
  if (s === null) return { online: false, label: "Mai collegata" };
  if (s <= ONLINE_WITHIN_SECONDS) return { online: true, label: `Ultima lettura ${s} s fa` };
  return { online: false, label: `Ultima lettura ${Math.max(1, Math.round(s / 60))} min fa` };
}

/** Proposta della nuova risposta della porta: campi di oggi invariati, più postazione, assegnazione, da_preparare e riepilogo. */
export function buildStationResponse(state: StationState, stationId: string) {
  const station = state.stations.find((s) => s.id === stationId);
  const active = activeOf(state, stationId);
  const order = active ? state.orders.find((o) => o.id === active.orderId) : undefined;
  const postazione = { id: stationId, nome: station?.name ?? "" };
  const in_coda = queueOf(state, stationId).length;
  if (!station || !active || !order) {
    return { postazione, ordine: null, messaggio: "Nessun ordine sulla postazione", cliente: null, righe: [], riepilogo: { tramogge_da_preparare: 0, manuali_da_preparare: 0, in_coda } };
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
    ordine: { id: order.id, numero: order.number, consegna: order.deliveryDate, assegnazione: active.id, inviato_alle: active.sentAt },
    cliente: { ragione_sociale: order.legalName, breve: shortCustomerName(order.legalName) },
    righe,
    riepilogo: {
      tramogge_da_preparare: righe.filter((r) => r.tramoggia && r.da_preparare).length,
      manuali_da_preparare: righe.filter((r) => !r.tramoggia && r.da_preparare).length,
      in_coda,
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
