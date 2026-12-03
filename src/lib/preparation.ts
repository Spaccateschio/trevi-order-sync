import { z } from "zod";

export type PreparationLine = {
  id: string;
  name: string | null;
  code: string | null;
  requested: number | null;
  unitId: string | null;
  unit: string | null;
  notes: string | null;
  sellerProductId: string | null;
  prepared: number | null;
  weight: number | null;
  state: "pending" | "confirmed" | "missing";
  version: number;
  confirmedBy: string | null;
  confirmedAt: string | null;
  sourceChanged: boolean;
};
export type PreparationEvent = {
  id: string;
  itemId: string | null;
  action: string;
  actorUserId: string;
  actor: string;
  assignedMemberId: string | null;
  before: Record<string, PreparationJson> | null;
  after: Record<string, PreparationJson>;
  at: string;
};
export type PreparationJson =
  string | number | boolean | null | PreparationJson[] | { [key: string]: PreparationJson };
export type PreparationOrder = {
  id: string;
  number: string | null;
  /** Numero del documento in Danea (purchase_orders.danea_number); assente finché non è assegnato. */
  daneaNumber?: number | null;
  /** DDT collegato con consegna «consegnato» (supplier_delivery_documents via order_delivery_progress). */
  delivered?: boolean;
  deliveredAt?: string | null;
  customer: string;
  deliveryDate: string | null;
  timeFrom: string | null;
  timeTo: string | null;
  address: string | null;
  notes: string | null;
  exportedAt: string | null;
  status: string;
  sourceSignature: string;
  version: number;
  assignedMemberId: string | null;
  readyAt: string | null;
  /** Passaggio calcolato dal database (_order_preparation_stage): unica regola per Preparazione, Ordini clienti, lampadina e porta. */
  stage?: string | null;
  /** DDT di Trevi Incassi collegato all'ordine: basta questo per «Pronti». */
  hasDdt?: boolean;
  /** Ordine servibile dalle tramogge: «Da preparare» e non scaricato da Danea. */
  hopperEligible?: boolean;
  lines: PreparationLine[];
  events: PreparationEvent[];
};
export type PreparationBundle = {
  companyId: string;
  /** Chi sta guardando: serve per «preso da me» e per i comandi riservati all'amministratore. L'autorità resta il database. */
  actorMemberId?: string | null;
  actorIsAdmin?: boolean;
  members: { id: string; name: string }[];
  orders: PreparationOrder[];
};
export const preparationInput = z
  .object({
    orderId: z.string().uuid(),
    action: z.enum(["assign", "confirm", "missing", "unlock", "ready"]),
    sourceSignature: z.string().regex(/^[a-f0-9]{32}$/),
    version: z.number().int().nonnegative(),
    itemId: z.string().uuid().nullable().default(null),
    lineVersion: z.number().int().nonnegative().nullable().default(null),
    assignedMemberId: z.string().uuid().nullable().default(null),
    quantity: z.number().finite().positive().nullable().default(null),
    weightKg: z.number().finite().positive().nullable().default(null),
  })
  .superRefine((value, ctx) => {
    if (
      ["confirm", "missing", "unlock"].includes(value.action) &&
      (!value.itemId || value.lineVersion === null)
    )
      ctx.addIssue({ code: "custom", message: "Riga e versione obbligatorie" });
    if (value.action === "confirm" && value.quantity === null)
      ctx.addIssue({ code: "custom", message: "Quantità obbligatoria" });
    if (value.action !== "confirm" && (value.quantity !== null || value.weightKg !== null))
      ctx.addIssue({ code: "custom", message: "Quantità e peso ammessi solo nella conferma" });
  });
export type PreparationCommand = z.input<typeof preparationInput>;
export const parsePreparationQuantity = (value: string) => {
  if (!value.trim()) return null;
  const number = Number(value.trim().replace(",", "."));
  return Number.isFinite(number) ? number : NaN;
};
export function canConfirmPreparation(line: PreparationLine, quantity: string, weight: string) {
  const q = parsePreparationQuantity(quantity),
    w = parsePreparationQuantity(weight);
  return (
    line.state === "pending" &&
    line.requested !== null &&
    Boolean(line.unitId && line.unit) &&
    q !== null &&
    Number.isFinite(q) &&
    q > 0 &&
    (w === null || (Number.isFinite(w) && w > 0))
  );
}
export function canCompletePreparation(
  order: PreparationOrder,
  members: PreparationBundle["members"],
) {
  return (
    !order.readyAt &&
    !order.exportedAt &&
    members.some((m) => m.id === order.assignedMemberId) &&
    order.lines.length > 0 &&
    order.lines.every((l) => l.state !== "pending" && !l.sourceChanged)
  );
}
export const PREPARATION_STAGES = ["da_preparare", "in_lavorazione", "pronto"] as const;
export type PreparationStage = (typeof PREPARATION_STAGES)[number];
export const PREPARATION_STAGE_LABEL: Record<PreparationStage, string> = {
  da_preparare: "Da preparare",
  in_lavorazione: "In lavorazione",
  pronto: "Pronti",
};
/** Colori dei tre passaggi: solo token di src/styles.css, uguali in Preparazione e Ordini clienti. */
export const PREPARATION_STAGE_TONE: Record<PreparationStage, { badge: string; card: string; tile: string; active: string }> = {
  da_preparare: {
    badge: "border-stage-todo/70 bg-stage-todo/20 text-foreground",
    card: "border-l-4 border-l-stage-todo",
    tile: "border-l-stage-todo",
    active: "bg-stage-todo/20",
  },
  in_lavorazione: {
    badge: "border-stage-working/70 bg-stage-working/20 text-foreground",
    card: "border-l-4 border-l-stage-working bg-stage-working/5",
    tile: "border-l-stage-working",
    active: "bg-stage-working/20",
  },
  pronto: {
    badge: "border-stage-ready/70 bg-stage-ready/20 text-foreground",
    card: "border-l-4 border-l-stage-ready bg-stage-ready/5",
    tile: "border-l-stage-ready",
    active: "bg-stage-ready/20",
  },
};
export function parsePreparationStage(value: unknown): PreparationStage | null {
  return PREPARATION_STAGES.find((stage) => stage === value) ?? null;
}
/**
 * Passaggio dell'ordine: quello calcolato dal database. Solo se manca (lettura vecchia o non riuscita)
 * si ricade sulla stessa regola con i dati già presenti, senza mai scrivere nulla.
 */
export function preparationStage(
  order: Pick<PreparationOrder, "stage" | "hasDdt" | "readyAt" | "assignedMemberId" | "lines">,
): PreparationStage {
  const fromDatabase = parsePreparationStage(order.stage);
  if (fromDatabase) return fromDatabase;
  if (order.readyAt || order.hasDdt) return "pronto";
  return order.assignedMemberId || order.lines.some((l) => l.state !== "pending")
    ? "in_lavorazione"
    : "da_preparare";
}
const OPEN_ORDER_STATUSES = ["inviato", "parzialmente_consegnato"];
/** Entrando in un ordine non ancora preso e non pronto lo si prende: è la presa che lo porta «In lavorazione». */
export function preparationTakeOnOpen(
  order: Pick<PreparationOrder, "stage" | "hasDdt" | "readyAt" | "assignedMemberId" | "lines" | "status">,
) {
  return !order.assignedMemberId && preparationStage(order) !== "pronto" && OPEN_ORDER_STATUSES.includes(order.status);
}
/** Righe e «Pronto» solo per chi ha preso l'ordine (stessa guardia del database). */
export function isPreparationMine(order: Pick<PreparationOrder, "assignedMemberId">, actorMemberId: string | null | undefined) {
  return Boolean(actorMemberId) && order.assignedMemberId === actorMemberId;
}
/** Rilascia solo chi ha preso l'ordine o un amministratore; mai un ordine già pronto. */
export function canReleasePreparation(
  order: Pick<PreparationOrder, "assignedMemberId" | "readyAt">,
  actor: Pick<PreparationBundle, "actorMemberId" | "actorIsAdmin">,
) {
  return Boolean(order.assignedMemberId) && !order.readyAt && (isPreparationMine(order, actor.actorMemberId) || actor.actorIsAdmin === true);
}
export type PreparationTakeResult = {
  result: "taken" | "already_mine" | "taken_by_other" | "ready";
  name: string | null;
};
export function parsePreparationTake(value: unknown): PreparationTakeResult {
  const row = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const result = row["result"];
  const name = row["name"];
  return {
    result: result === "taken" || result === "already_mine" || result === "taken_by_other" ? result : "ready",
    name: typeof name === "string" ? name : null,
  };
}
export function preparationStatus(order: PreparationOrder) {
  return PREPARATION_STAGE_LABEL[preparationStage(order)];
}
export function preparationError(message: string) {
  if (message.includes("PREP_FORBIDDEN"))
    return "Preparazione non disponibile o accesso non autorizzato.";
  if (message.includes("PREP_SOURCE_CHANGED"))
    return "L'ordine è cambiato. Ricarica i dati prima di confermare.";
  if (message.includes("PREP_CONFLICT"))
    return "Un altro preparatore ha aggiornato questi dati. Ricarica prima di continuare.";
  if (message.includes("PREP_LOCKED"))
    return "Ordine non modificabile: già scaricato da Danea o non più attivo.";
  if (message.includes("PREP_READY")) return "L'ordine è già pronto e non può essere modificato.";
  if (message.includes("PREP_LINE_LOCKED"))
    return "Riga già confermata: ricarica i dati e usa la matita per correggere.";
  if (message.includes("PREP_NOT_OWNER"))
    return "Ordine preso da un altro preparatore: può prepararlo o rilasciarlo solo chi l'ha preso, oppure un amministratore può rilasciarlo.";
  if (message.includes("PREP_TAKEN"))
    return "Un collega ha preso questo ordine un istante prima di te.";
  if (message.includes("PREP_INVALID_MEMBER")) return "Scegli un preparatore attivo dell'azienda.";
  if (message.includes("PREP_INCOMPLETE"))
    return "Conferma tutte le righe o segnale come mancanti prima di completare.";
  return "Operazione non riuscita. I valori inseriti sono conservati; ricarica e riprova.";
}

/** Arretrato = ordine già consegnato: il DDT collegato risulta «consegnato» (Trevi Incassi). La data richiesta dal cliente non conta. */
export function isPreparationBacklog(order: Pick<PreparationOrder, "deliveredAt" | "delivered">) {
  return order.delivered === true || Boolean(order.deliveredAt);
}
/** Solo presentazione: separa gli ordini correnti dagli arretrati senza toccare lo stato dell'ordine. */
export function splitPreparationOrders<T extends Pick<PreparationOrder, "deliveredAt" | "delivered">>(orders: T[]) {
  const current: T[] = [],
    backlog: T[] = [];
  for (const order of orders) (isPreparationBacklog(order) ? backlog : current).push(order);
  return { current, backlog };
}
/** Etichetta del numero Danea, solo quando esiste davvero. */
export function preparationDaneaLabel(order: Pick<PreparationOrder, "daneaNumber">) {
  return typeof order.daneaNumber === "number" ? `N. ${order.daneaNumber}` : null;
}
/** La ricerca trova cliente, ORD del cliente e numero Danea («12» oppure «N. 12»). */
export function preparationMatchesSearch(
  order: Pick<PreparationOrder, "customer" | "number" | "daneaNumber">,
  search: string,
) {
  const text = search.trim().toLocaleLowerCase("it");
  if (!text) return true;
  const danea = preparationDaneaLabel(order);
  const haystack = `${order.customer} ${order.number ?? ""} ${danea ?? ""} ${danea ? danea.replace(/\s+/g, "") : ""}`;
  return haystack.toLocaleLowerCase("it").includes(text);
}
/**
 * Aggiunge il numero Danea agli ordini dell'elenco, a blocchi di 100.
 * Sola lettura: se la lettura non riesce l'elenco resta utilizzabile, senza numero.
 */
export async function withDaneaNumbers(
  bundle: PreparationBundle,
  read: (orderIds: string[]) => Promise<{ id: string; danea_number: number | null }[]>,
): Promise<PreparationBundle> {
  const numbers = new Map<string, number>();
  const ids = bundle.orders.map((order) => order.id);
  for (let start = 0; start < ids.length; start += 100) {
    let rows: { id: string; danea_number: number | null }[] = [];
    try {
      rows = await read(ids.slice(start, start + 100));
    } catch {
      rows = [];
    }
    for (const row of rows)
      if (typeof row.danea_number === "number") numbers.set(row.id, row.danea_number);
  }
  return {
    ...bundle,
    orders: bundle.orders.map((order) => ({
      ...order,
      daneaNumber: numbers.get(order.id) ?? null,
    })),
  };
}
/**
 * Aggiunge lo stato di consegna letto dal DDT collegato, a blocchi di 100.
 * Sola lettura: se la lettura non riesce nessun ordine diventa arretrato.
 */
export async function withDeliveryState(
  bundle: PreparationBundle,
  read: (orderIds: string[]) => Promise<{ order_id: string; consegna_stato: string | null; consegna_at: string | null }[]>,
): Promise<PreparationBundle> {
  const delivered = new Map<string, string | null>();
  const ids = bundle.orders.map((order) => order.id);
  for (let start = 0; start < ids.length; start += 100) {
    let rows: { order_id: string; consegna_stato: string | null; consegna_at: string | null }[] = [];
    try {
      rows = await read(ids.slice(start, start + 100));
    } catch {
      rows = [];
    }
    for (const row of rows) if (row.consegna_stato === "consegnato") delivered.set(row.order_id, row.consegna_at);
  }
  return {
    ...bundle,
    orders: bundle.orders.map((order) => ({
      ...order,
      delivered: delivered.has(order.id),
      deliveredAt: delivered.get(order.id) ?? null,
    })),
  };
}
