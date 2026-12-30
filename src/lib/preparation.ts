import { z } from "zod";

export type PreparationLine = {
  id: string;
  name: string | null;
  code: string | null;
  requested: number | null;
  unitId: string | null;
  unit: string | null;
  /** U.M. scritta nell'ordine; null se l'ordine non la indica e `unit` è quella scelta dal preparatore. */
  orderUnit?: string | null;
  /** U.M. di vendita fotografata sulla riga: decide il modo di inserimento senza modificare l’ordine. */
  priceUnit?: string | null;
  outcome?: "finished" | "resume" | "replace" | null;
  preparerNote?: string | null;
  customerNotifiedAt?: string | null;
  /** Motivo detto al cliente alla chiusura dell'ordine. */
  closeReason?: PreparationCloseReason | null;
  closeReasonText?: string | null;
  /** Articolo aggiunto dal fornitore in Preparazione: non è una riga dell'ordine del cliente. */
  added?: boolean;
  notes: string | null;
  sellerProductId: string | null;
  prepared: number | null;
  weight: number | null;
  state: "pending" | "confirmed" | "missing";
  version: number;
  confirmedBy: string | null;
  confirmedAt: string | null;
  sourceChanged: boolean;
  /** Pesata registrata sulla riga (lordo, tara totale, provenienza); assente se il peso è stato scritto già netto. */
  weighing?: PreparationLineWeighing | null;
  /** «Da dove viene»: lotti e fornitori registrati sulla riga (solo tracciabilità, mai giacenza). */
  origins?: PreparationOrigin[];
};
/** Provenienza salvata su una riga: copia di fornitore e codice al momento della preparazione. */
export type PreparationOrigin = {
  lotId: string | null;
  supplierId: string | null;
  supplierName: string | null;
  code: string | null;
  producer?: string | null;
  producerLotCode?: string | null;
  quantity: number | null;
  unit?: string | null;
  /** true = lotto più vecchio registrato in automatico; false = scelto dal preparatore. */
  proposed: boolean;
  /** true = `code` è un codice di riferimento creato dall'app perché il lotto mancava. */
  generated?: boolean;
};
export type PreparationLot = {
  id: string;
  supplierId: string | null;
  supplierName: string | null;
  code: string;
  producer?: string | null;
  producerLotCode?: string | null;
  enteredAt: string;
};
export type PreparationSupplier = { id: string; name: string };
export type PreparationOriginData = {
  /** Lotti disponibili per prodotto del fornitore, dal più vecchio. */
  lots: Record<string, PreparationLot[]>;
  /** Fornitori da cui si è comprato il prodotto (o collegati, se non ci sono lotti). */
  suppliers: Record<string, PreparationSupplier[]>;
  /** Anagrafica fornitori attiva dell'azienda, per «+ Altro fornitore». */
  allSuppliers: PreparationSupplier[];
};
export type PreparationLineWeighing = {
  grossKg: number | null;
  /** Tara totale: tara × contenitori. */
  tareKg: number | null;
  containers: number | null;
  tareId: string | null;
  sourceKind: "scale" | "hopper" | null;
  sourceName: string | null;
  sourceEdited: boolean | null;
};
export type PreparationTare = { id: string; name: string; weightKg: number };
/** hasKey: bilancia vera con una chiave valida, quindi con il peso in diretta. */
export type PreparationScale = { id: string; name: string; isTest: boolean; hasKey?: boolean };
export type PreparationHopper = { id: string; name: string; productId: string | null };
export type PreparationWeighing = {
  tares: PreparationTare[];
  scales: PreparationScale[];
  hoppers: PreparationHopper[];
  /** Tara abituale per prodotto del fornitore. */
  defaults: Record<string, string>;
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
  addressKind?: "destinazione" | "solo_ordine" | null;
  deliveryOverride?: PreparationDeliveryAddress | null;
  /** Verified seller admin/operator and not yet in delivery; missing facts never grant access. */
  canManage?: boolean;
  notes: string | null;
  exportedAt: string | null;
  /** Ultimo scarico: con il file esportato a mano oppure dallo scarico automatico di Danea. */
  daneaKind?: "file" | "automatico" | null;
  /** Modificato dopo lo scarico: torna scaricabile con lo stesso numero Danea. */
  daneaRedownload?: boolean;
  status: string;
  sourceSignature: string;
  version: number;
  assignedMemberId: string | null;
  /** Messaggio facoltativo inviato al cliente alla chiusura. */
  customerMessage?: string | null;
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
  /** Sigle delle U.M. attive dell'azienda: servono solo per scegliere l'unità quando l'ordine non la indica. */
  units?: string[];
  /** Tare, bilance e tramogge attive: aiuti facoltativi, mai necessari per salvare. */
  weighing?: PreparationWeighing;
  /** Lotti e fornitori per «Da dove viene»: facoltativi, mai necessari per salvare. */
  origin?: PreparationOriginData;
  orders: PreparationOrder[];
};
/** Campi facoltativi della pesata, uguali per righe ordinate e articoli aggiunti. */
const weighingFields = {
  grossKg: z.number().finite().positive().nullable().default(null),
  tareKg: z.number().finite().nonnegative().nullable().default(null),
  containers: z.number().int().min(1).max(999).nullable().default(null),
  tareId: z.string().uuid().nullable().default(null),
  sourceKind: z.enum(["scale", "hopper"]).nullable().default(null),
  sourceId: z.string().uuid().nullable().default(null),
  sourceEdited: z.boolean().nullable().default(null),
};
/** Azioni che scrivono una quantità: prima conferma, correzione dichiarata, somma dichiarata. */
const QUANTITY_ACTIONS = ["confirm", "correct", "add"];
export const preparationInput = z
  .object({
    orderId: z.string().uuid(),
    action: z.enum([
      "assign",
      "confirm",
      "missing",
      "unlock",
      "ready",
      "correct",
      "add",
      "restore",
      "ready_incomplete",
      "finish",
      "resume",
      "replace",
      "note",
    ]),
    sourceSignature: z.string().regex(/^[a-f0-9]{32}$/),
    version: z.number().int().nonnegative(),
    itemId: z.string().uuid().nullable().default(null),
    lineVersion: z.number().int().nonnegative().nullable().default(null),
    assignedMemberId: z.string().uuid().nullable().default(null),
    quantity: z.number().finite().positive().nullable().default(null),
    weightKg: z.number().finite().positive().nullable().default(null),
    preparerNote: z.string().max(2000).nullable().default(null),
    notifyCustomer: z.boolean().default(false),
    ...weighingFields,
    /** U.M. scelta dal preparatore: usata dal database solo se l'ordine non ne indica una. */
    unitCode: z.string().trim().min(1).max(20).nullable().default(null),
  })
  .superRefine((value, ctx) => {
    if (
      [
        "confirm",
        "missing",
        "unlock",
        "correct",
        "add",
        "restore",
        "finish",
        "resume",
        "replace",
        "note",
      ].includes(value.action) &&
      (!value.itemId || value.lineVersion === null)
    )
      ctx.addIssue({ code: "custom", message: "Riga e versione obbligatorie" });
    if (QUANTITY_ACTIONS.includes(value.action) && value.quantity === null && value.weightKg === null)
      ctx.addIssue({ code: "custom", message: "Quantità o peso obbligatorio" });
    if (
      ![...QUANTITY_ACTIONS, "finish", "resume", "replace", "note"].includes(value.action) &&
      (value.quantity !== null || value.weightKg !== null || value.unitCode !== null)
    )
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
    validPreparationAmounts(line.orderUnit ?? line.unit, line.priceUnit, q, w)
  );
}
export function canCompletePreparation(
  order: PreparationOrder,
  members: PreparationBundle["members"],
) {
  return (
    !order.readyAt &&
    members.some((m) => m.id === order.assignedMemberId) &&
    order.lines.length > 0 &&
    order.lines.every((l) => l.state !== "pending" && !l.sourceChanged)
  );
}
/** Chiusura mai bloccata dalle righe: basta che l'ordine sia aperto, preso da un preparatore attivo e con articoli. */
export function canClosePreparation(
  order: PreparationOrder,
  members: PreparationBundle["members"],
) {
  return (
    !order.readyAt &&
    members.some((m) => m.id === order.assignedMemberId) &&
    order.lines.length > 0
  );
}
export type PreparationCardTone = "todo" | "partial" | "done" | "unavailable" | "finished";
type CardLine = Pick<PreparationLine, "state" | "requested" | "prepared"> &
  Partial<Pick<PreparationLine, "outcome" | "unit" | "orderUnit" | "priceUnit" | "weight">>;
/** Colore della card: blu da completare, giallo parziale, verde completato (anche oltre l'ordinato), grigio non disponibile. */
export function preparationCardTone(line: CardLine): PreparationCardTone {
  if (line.outcome === "resume" || line.outcome === "replace") return "partial";
  if (line.state === "missing") return "unavailable";
  if (line.outcome === "finished") return "finished";
  if (line.state !== "confirmed") return "todo";
  if (preparationWeightSuffices(line.orderUnit ?? line.unit, line.priceUnit) && positivePreparationAmount(line.weight)) return "done";
  if (line.prepared === null) return "todo";
  if (line.requested === null || line.unit === null || line.unit === "") return "partial";
  if (
    line.unit !== undefined &&
    preparationFieldMode(line.orderUnit ?? line.unit, line.priceUnit) === "sale-unit"
  )
    return "done";
  if (
    line.unit !== undefined &&
    preparationFieldMode(line.orderUnit ?? line.unit, line.priceUnit) === "count-weight" &&
    line.weight == null
  )
    return "partial";
  return line.requested !== null && line.prepared < line.requested ? "partial" : "done";
}
const round4 = (value: number) => Math.round(value * 10000) / 10000;
/** Quanto manca rispetto all'ordinato, mai negativo; null se l'ordinato non è indicato. */
export function preparationMissingAmount(line: CardLine) {
  if (line.state === "confirmed" && preparationWeightSuffices(line.orderUnit ?? line.unit, line.priceUnit) && positivePreparationAmount(line.weight)) return null;
  if (
    line.unit !== undefined &&
    preparationFieldMode(line.orderUnit ?? line.unit, line.priceUnit) === "sale-unit"
  )
    return null;
  if (line.requested === null) return null;
  if (line.state === "missing") return 0;
  return Math.max(
    0,
    round4(line.requested - (line.state === "confirmed" ? (line.prepared ?? 0) : 0)),
  );
}
const cardNumber = (value: number | null) =>
  value === null ? "—" : new Intl.NumberFormat("it-IT", { maximumFractionDigits: 4 }).format(value);
/** Testo di stato della card, sempre nella U.M. dell'ordine. */
export function preparationCardStatus(line: CardLine & Pick<PreparationLine, "unit">) {
  const unit = line.unit ?? "";
  const tone = preparationCardTone(line);
  if (tone === "unavailable") return "Non disponibile";
  if (tone === "finished")
    return `Non ne ho altro · dati ${cardNumber(line.prepared)} ${unit}`.trim();
  if (line.outcome === "resume")
    return line.prepared === null
      ? "Da riprendere"
      : `Da riprendere · Preparati ${cardNumber(line.prepared)} ${unit}`.trim();
  if (line.outcome === "replace")
    return line.prepared === null
      ? "Da sostituire"
      : `Da sostituire · Preparati ${cardNumber(line.prepared)} ${unit}`.trim();
  if (
    tone === "partial" &&
    preparationFieldMode(line.orderUnit ?? line.unit, line.priceUnit) === "count-weight" &&
    line.weight == null
  )
    return `Parziale · Preparati ${cardNumber(line.prepared)} ${unit} · Peso non indicato`;
  if (tone === "partial" && !unit)
    return `Parziale · Preparati ${cardNumber(line.prepared)} · Unità non indicata`;
  if (tone === "partial" && line.requested === null)
    return `Parziale · Preparati ${cardNumber(line.prepared)} ${unit} · Quantità ordinata non indicata`;
  if (tone === "done" && preparationWeightSuffices(line.orderUnit ?? line.unit, line.priceUnit) && positivePreparationAmount(line.weight))
    return `Completato: ${cardNumber(line.weight ?? null)} kg`;
  if (tone === "todo") return `Da completare: ${cardNumber(line.requested)} ${unit}`.trim();
  if (tone === "partial")
    return `Preparati ${cardNumber(line.prepared)} · mancano ${cardNumber(preparationMissingAmount(line))} ${unit}`.trim();
  return `Completato: ${cardNumber(line.prepared)} ${unit}`.trim();
}
/** Prodotti non completati alla chiusura: da preparare, parziali o con ordine cambiato. «Non disponibile» è una scelta fatta. */
export function preparationIncompleteLines(order: Pick<PreparationOrder, "lines">) {
  return order.lines.flatMap((line) => {
    const tone = preparationCardTone(line);
    if (tone === "unavailable" || tone === "finished") return [];
    if (tone === "done" && !line.sourceChanged) return [];
    return [
      {
        line,
        missing: preparationMissingAmount(line),
        changed: line.sourceChanged && tone === "done",
      },
    ];
  });
}
const eventNumber = (value: PreparationJson | undefined) =>
  typeof value === "number"
    ? value
    : typeof value === "string" && value.trim() && Number.isFinite(Number(value))
      ? Number(value)
      : null;
/** «Prima: 6 → 8»: l'ultima operazione sulla riga, solo se è una correzione o una somma dichiarata. */
export function preparationPreviousValue(order: Pick<PreparationOrder, "events">, itemId: string) {
  const last = order.events.find((event) => event.itemId === itemId);
  if (!last || (last.action !== "correct" && last.action !== "add")) return null;
  const before = eventNumber(last.before?.["prepared_quantity"]);
  const after = eventNumber(last.after["prepared_quantity"]);
  return before === null || after === null || before === after
    ? null
    : { before, after, action: last.action };
}
/** Normalizza solo il confronto: non riscrive mai le sigle originali. */
export function normalizePreparationUnit(unit: string | null | undefined) {
  const value = unit?.trim().toLocaleLowerCase("it") ?? "";
  const aliases: Record<string, string> = {
    cassa: "cs",
    pz: "n",
    pezzo: "n",
    nr: "n",
    mazzo: "mz",
    confezione: "conf",
  };
  return aliases[value] ?? value;
}
export function preparationFieldMode(
  orderUnit: string | null | undefined,
  saleUnit: string | null | undefined,
) {
  const order = normalizePreparationUnit(orderUnit);
  const sale = normalizePreparationUnit(saleUnit?.trim() || orderUnit);
  if (sale === "kg" || sale === "g")
    return order === "kg" || order === "g" ? "weight" : "count-weight";
  return order === sale ? "same" : "sale-unit";
}
/** Il peso netto basta per ordini a numero/confezioni evasi in kg; non converte né inventa pezzi. */
export function preparationWeightSuffices(orderUnit: string | null | undefined, saleUnit: string | null | undefined) {
  return Boolean(orderUnit?.trim()) && preparationFieldMode(orderUnit, saleUnit) === "count-weight" && normalizePreparationUnit(saleUnit) === "kg";
}
const positivePreparationAmount = (value: number | null | undefined) => value != null && Number.isFinite(value) && value > 0;
/** Quantità facoltativa solo con un peso positivo per gli articoli evasi in kg. Il netto deve restare valido. */
export function validPreparationAmounts(orderUnit: string | null | undefined, saleUnit: string | null | undefined, quantity: number | null, weight: number | null, netValid = true) {
  return netValid && (quantity === null || positivePreparationAmount(quantity)) && (weight === null || positivePreparationAmount(weight)) && (positivePreparationAmount(quantity) || (preparationWeightSuffices(orderUnit, saleUnit) && positivePreparationAmount(weight)));
}
export function preparationNeedsWeight(line: Pick<PreparationLine, "unit" | "priceUnit">) {
  return preparationFieldMode(line.unit, line.priceUnit) === "count-weight";
}
/** Nessun confronto fra numeri in unità diverse, nessuna tolleranza. */
export function preparationShortfall(
  requested: number | null,
  prepared: number | null,
  mode: ReturnType<typeof preparationFieldMode>,
) {
  if (requested === null || mode === "sale-unit") return null;
  const difference = Math.max(0, requested - (prepared ?? 0));
  return difference > 0 && round4(difference) === 0 ? difference : round4(difference);
}
/**
 * Valore scritto a tastierino valido per il salvataggio: basta una U.M. scritta (dell'ordine o scelta), quantità > 0,
 * peso facoltativo > 0. Non servono né l'id della U.M. né la quantità ordinata: il dettaglio non blocca mai.
 */
export function validPreparationEntry(
  unit: string | null | undefined,
  quantity: string,
  weight: string,
) {
  const q = parsePreparationQuantity(quantity),
    w = parsePreparationQuantity(weight);
  return (
    Boolean(unit?.trim()) &&
    q !== null &&
    Number.isFinite(q) &&
    q > 0 &&
    (w === null || (Number.isFinite(w) && w > 0))
  );
}
export type PreparationKey =
  "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "," | "back";
/** Tastierino: cifre, una sola virgola, cancella; massimo 4 decimali e 7 cifre intere. */
export function preparationKeypad(value: string, key: PreparationKey) {
  if (key === "back") return value.slice(0, -1);
  if (key === ",") return value.includes(",") ? value : `${value || "0"},`;
  const [whole = "", decimals] = value.split(",");
  if (decimals !== undefined) return decimals.length >= 4 ? value : value + key;
  if (whole === "0") return key;
  return whole.length >= 7 ? value : value + key;
}
/** Somma dichiarata: totale mostrato prima di salvare. */
export function preparationSum(current: number | null, added: string) {
  const value = parsePreparationQuantity(added);
  return value === null || !Number.isFinite(value) ? null : round4((current ?? 0) + value);
}
export const PREPARATION_STAGES = ["da_preparare", "in_lavorazione", "pronto"] as const;
export type PreparationStage = (typeof PREPARATION_STAGES)[number];
export const PREPARATION_STAGE_LABEL: Record<PreparationStage, string> = {
  da_preparare: "Da preparare",
  in_lavorazione: "In lavorazione",
  pronto: "Pronti",
};
/** Colori dei tre passaggi: solo token di src/styles.css, uguali in Preparazione e Ordini clienti. */
export const PREPARATION_STAGE_TONE: Record<
  PreparationStage,
  { badge: string; card: string; tile: string; active: string }
> = {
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
 * Only the database stage is authoritative; missing or unknown stages require a retry.
 */
export function preparationStage(
  order: Pick<PreparationOrder, "stage" | "hasDdt" | "readyAt" | "assignedMemberId" | "lines">,
): PreparationStage | null {
  return parsePreparationStage(order.stage);
}
const OPEN_ORDER_STATUSES = ["inviato", "parzialmente_consegnato"];
/** Entrando in un ordine non ancora preso e non pronto lo si prende: è la presa che lo porta «In lavorazione». */
export function preparationTakeOnOpen(
  order: Pick<
    PreparationOrder,
    "stage" | "hasDdt" | "readyAt" | "assignedMemberId" | "lines" | "status"
  >,
) {
  const stage = preparationStage(order);
  return (
    stage !== null &&
    stage !== "pronto" &&
    !order.assignedMemberId &&
    OPEN_ORDER_STATUSES.includes(order.status)
  );
}
/** Righe e «Pronto» solo per chi ha preso l'ordine (stessa guardia del database). */
export function isPreparationMine(
  order: Pick<PreparationOrder, "assignedMemberId">,
  actorMemberId: string | null | undefined,
) {
  return Boolean(actorMemberId) && order.assignedMemberId === actorMemberId;
}
/** Rilascia solo chi ha preso l'ordine o un amministratore; mai un ordine già pronto. */
export function canReleasePreparation(
  order: Pick<PreparationOrder, "assignedMemberId" | "readyAt">,
  actor: Pick<PreparationBundle, "actorMemberId" | "actorIsAdmin">,
) {
  return (
    Boolean(order.assignedMemberId) &&
    !order.readyAt &&
    (isPreparationMine(order, actor.actorMemberId) || actor.actorIsAdmin === true)
  );
}
export type PreparationTakeResult = {
  result: "taken" | "already_mine" | "taken_by_other" | "ready";
  name: string | null;
};
export function parsePreparationTake(value: unknown): PreparationTakeResult {
  const row =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const result = row["result"];
  const name = row["name"];
  return {
    result:
      result === "taken" || result === "already_mine" || result === "taken_by_other"
        ? result
        : "ready",
    name: typeof name === "string" ? name : null,
  };
}
export function preparationStatus(order: PreparationOrder) {
  const stage = preparationStage(order);
  return stage ? PREPARATION_STAGE_LABEL[stage] : "Stato non aggiornato";
}
export function preparationError(message: string) {
  if (message.includes("PREP_INVALID_NET"))
    return "Netto zero o negativo: controlla lordo e tara, oppure togli la tara.";
  if (message.includes("PREP_TARE_EXISTS")) return "Esiste già una tara con questo nome.";
  if (message.includes("PREP_INVALID_TARE"))
    return "Tara non valida: scrivi un nome e un peso maggiore di zero.";
  if (message.includes("PREP_INVALID_SOURCE"))
    return "Bilancia o tramoggia non più disponibile: scrivi il peso a mano.";
  if (message.includes("PREP_INVALID_LOT"))
    return "Lotto non più disponibile per questo prodotto: scegline un altro o scrivi il fornitore.";
  if (message.includes("PREP_INVALID_ORIGIN"))
    return "Provenienza non valida: scegli un lotto o un fornitore, oppure scrivi un nome.";
  if (message.includes("PREP_INVALID_PRODUCT"))
    return "Prodotto non trovato nel catalogo: cercalo di nuovo.";
  if (message.includes("PREP_INVALID_NOTICE"))
    return "Avviso non valido: controlla motivi e testi e riprova.";
  if (message.includes("PREP_INVALID_LINE"))
    return "Prodotto non più presente nell'ordine: ricarica i dati.";
  if (message.includes("PREP_FORBIDDEN"))
    return "Preparazione non disponibile o accesso non autorizzato.";
  if (message.includes("PREP_SOURCE_CHANGED"))
    return "L'ordine è cambiato. Ricarica i dati prima di confermare.";
  if (message.includes("PREP_CONFLICT"))
    return "Un altro preparatore ha aggiornato questi dati. Ricarica prima di continuare.";
  if (message.includes("PREP_LOCKED"))
    return "Ordine non modificabile: non è più attivo.";
  if (message.includes("DANEA_FILE_FORBIDDEN"))
    return "Solo amministratore e operatore possono esportare il file per Danea.";
  if (message.includes("DANEA_FILE_INVALID"))
    return "Uno degli ordini scelti non si può esportare. Ricarica l'elenco e riprova.";
  if (message.includes("PREP_READY")) return "L'ordine è già pronto e non può essere modificato.";
  if (message.includes("PREP_LINE_LOCKED"))
    return "Riga già aggiornata: ricarica i dati e riprova.";
  if (message.includes("PREP_NOT_OWNER"))
    return "Ordine preso da un altro preparatore: può prepararlo o rilasciarlo solo chi l'ha preso, oppure un amministratore può rilasciarlo.";
  if (message.includes("PREP_TAKEN"))
    return "Un collega ha preso questo ordine un istante prima di te.";
  if (message.includes("PREP_INVALID_MEMBER")) return "Scegli un preparatore attivo dell'azienda.";
  if (message.includes("PREP_UNIT_REQUIRED")) return "Scegli l'unità di misura prima di salvare.";
  if (message.includes("PREP_INVALID_QUANTITY"))
    return "Quantità non valida: scrivi un numero maggiore di zero.";
  if (message.includes("PREP_INCOMPLETE"))
    return "Conferma tutte le righe o segnale come mancanti prima di completare.";
  return "Operazione non riuscita. I valori inseriti sono conservati; ricarica e riprova.";
}

/** Arretrato = ordine già consegnato: il DDT collegato risulta «consegnato» (Trevi Incassi). La data richiesta dal cliente non conta. */
export function isPreparationBacklog(order: Pick<PreparationOrder, "deliveredAt" | "delivered">) {
  return order.delivered === true || Boolean(order.deliveredAt);
}
/** Solo presentazione: separa gli ordini correnti dagli arretrati senza toccare lo stato dell'ordine. */
export function splitPreparationOrders<
  T extends Pick<PreparationOrder, "deliveredAt" | "delivered">,
>(orders: T[]) {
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
export type PreparationDaneaState = {
  orderId: string;
  kind: "file" | "automatico" | null;
  redownload: boolean;
};
/** Aggiunge «scaricato con» e «Da riscaricare». Sola lettura: se manca, l'elenco resta com'è. */
export function withDaneaState(bundle: PreparationBundle, rows: unknown): PreparationBundle {
  const byOrder = new Map<string, PreparationDaneaState>();
  if (Array.isArray(rows))
    for (const row of rows as Partial<PreparationDaneaState>[])
      if (row && typeof row.orderId === "string")
        byOrder.set(row.orderId, {
          orderId: row.orderId,
          kind: row.kind === "file" || row.kind === "automatico" ? row.kind : null,
          redownload: row.redownload === true,
        });
  return {
    ...bundle,
    orders: bundle.orders.map((order) => {
      const state = byOrder.get(order.id);
      return {
        ...order,
        daneaKind: state?.kind ?? null,
        daneaRedownload: Boolean(order.exportedAt && state?.redownload),
      };
    }),
  };
}
/**
 * «DA COMPLETARE»: ordine iniziato davvero (preso o con una riga lavorata) e non ancora pronto.
 * Il solo scarico Danea porta l'ordine «In preparazione» ma non mette il timbro. Solo un avviso.
 */
export function preparationToComplete(
  order: Pick<PreparationOrder, "stage" | "readyAt" | "hasDdt" | "assignedMemberId" | "lines">,
) {
  return (
    preparationStage(order) === "in_lavorazione" &&
    (Boolean(order.assignedMemberId) || order.lines.some((line) => line.state !== "pending"))
  );
}
/** Tab «Da inviare a Danea»: pronti non ancora scaricati e ordini «Da riscaricare». */
export function preparationToSendDanea(
  order: Pick<
    PreparationOrder,
    "stage" | "readyAt" | "hasDdt" | "assignedMemberId" | "lines" | "exportedAt" | "daneaRedownload"
  >,
) {
  if (preparationStage(order) === null) return false;
  if (order.exportedAt) return order.daneaRedownload === true;
  return preparationStage(order) === "pronto";
}
/**
 * Aggiunge lo stato di consegna letto dal DDT collegato, a blocchi di 100.
 * Sola lettura: se la lettura non riesce nessun ordine diventa arretrato.
 */
export async function withDeliveryState(
  bundle: PreparationBundle,
  read: (
    orderIds: string[],
  ) => Promise<{ order_id: string; consegna_stato: string | null; consegna_at: string | null }[]>,
): Promise<PreparationBundle> {
  const delivered = new Map<string, string | null>();
  const ids = bundle.orders.map((order) => order.id);
  for (let start = 0; start < ids.length; start += 100) {
    let rows: { order_id: string; consegna_stato: string | null; consegna_at: string | null }[] =
      [];
    try {
      rows = await read(ids.slice(start, start + 100));
    } catch {
      rows = [];
    }
    for (const row of rows)
      if (row.consegna_stato === "consegnato") delivered.set(row.order_id, row.consegna_at);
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

/** Motivi a tasti del popup «Cosa dico al cliente?». */
export const PREPARATION_CLOSE_REASONS = [
  { value: "finito_oggi", label: "Finito oggi" },
  { value: "non_disponibile", label: "Non disponibile" },
  { value: "arriva_domani", label: "Arriva domani" },
  { value: "sostituito", label: "Sostituito" },
  { value: "altro", label: "Altro" },
] as const;
export type PreparationCloseReason = (typeof PREPARATION_CLOSE_REASONS)[number]["value"];
const closeReasonValues = PREPARATION_CLOSE_REASONS.map((r) => r.value) as [
  PreparationCloseReason,
  ...PreparationCloseReason[],
];
/** Motivo proposto solo quando l'esito della riga lo dice già; altrimenti nessun tasto premuto. */
export function preparationDefaultCloseReason(line: CardLine): PreparationCloseReason | null {
  if (line.outcome === "replace") return "sostituito";
  const tone = preparationCardTone(line);
  if (tone === "finished") return "finito_oggi";
  if (tone === "unavailable") return "non_disponibile";
  return null;
}
export type PreparationCloseRow = {
  line: PreparationLine;
  status: string;
  alreadyNotified: boolean;
  defaultReason: PreparationCloseReason | null;
};
/** Righe del popup: tutto ciò che il cliente non riceve per intero, comprese le righe già chiuse come finite o non disponibili. */
export function preparationCloseRows(order: Pick<PreparationOrder, "lines">): PreparationCloseRow[] {
  return order.lines.flatMap((line) => {
    const tone = preparationCardTone(line);
    if (tone === "done" && !line.sourceChanged) return [];
    const missing = preparationMissingAmount(line);
    const status =
      line.outcome || line.requested === null || !missing || tone === "todo"
        ? preparationCardStatus(line)
        : `Mancano ${cardNumber(missing)} ${line.orderUnit ?? line.unit ?? ""}`.trim();
    return [
      {
        line,
        status,
        alreadyNotified: Boolean(line.customerNotifiedAt),
        defaultReason: preparationDefaultCloseReason(line),
      },
    ];
  });
}
export type PreparationCloseChoice = {
  notify: boolean;
  reason: PreparationCloseReason | null;
  text: string;
};
export type PreparationCloseNotice = {
  itemId: string;
  added: boolean;
  reason: PreparationCloseReason | null;
  text: string | null;
};
/** Avvisi da inviare: mai le righe già avvisate, mai quelle con «Avvisa il cliente» spento. */
export function preparationCloseNotices(
  rows: PreparationCloseRow[],
  choices: Record<string, PreparationCloseChoice | undefined>,
): PreparationCloseNotice[] {
  return rows.flatMap((row) => {
    if (row.alreadyNotified) return [];
    const choice = choices[row.line.id];
    if (choice && !choice.notify) return [];
    const reason = choice ? choice.reason : row.defaultReason;
    const text = reason === "altro" ? choice?.text.trim() || null : null;
    return [{ itemId: row.line.id, added: row.line.added === true, reason, text }];
  });
}
export const preparationCloseInput = z.object({
  orderId: z.string().uuid(),
  sourceSignature: z.string().regex(/^[a-f0-9]{32}$/),
  version: z.number().int().nonnegative(),
  notices: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        added: z.boolean(),
        reason: z.enum(closeReasonValues).nullable(),
        text: z.string().max(120).nullable(),
      }),
    )
    .max(500),
  message: z.string().max(500),
});
export type PreparationCloseCommand = z.input<typeof preparationCloseInput>;
/** Comandi sugli articoli aggiunti dal fornitore: stesse azioni delle righe ordinate, più aggiunta e rimozione. */
export const preparationAddedLineInput = z
  .object({
    orderId: z.string().uuid(),
    action: z.enum([
      "create",
      "remove",
      "confirm",
      "missing",
      "unlock",
      "correct",
      "add",
      "restore",
      "finish",
      "resume",
      "replace",
      "note",
    ]),
    sourceSignature: z.string().regex(/^[a-f0-9]{32}$/),
    lineId: z.string().uuid().nullable().default(null),
    lineVersion: z.number().int().nonnegative().nullable().default(null),
    productId: z.string().uuid().nullable().default(null),
    quantity: z.number().finite().positive().nullable().default(null),
    weightKg: z.number().finite().positive().nullable().default(null),
    unitCode: z.string().trim().min(1).max(20).nullable().default(null),
    preparerNote: z.string().max(2000).nullable().default(null),
    notifyCustomer: z.boolean().default(false),
    ...weighingFields,
  })
  .superRefine((value, ctx) => {
    if (value.action === "create") {
      if (!value.productId || value.quantity === null)
        ctx.addIssue({ code: "custom", message: "Prodotto e quantità obbligatori" });
    } else if (!value.lineId || value.lineVersion === null)
      ctx.addIssue({ code: "custom", message: "Riga e versione obbligatorie" });
    if (QUANTITY_ACTIONS.includes(value.action) && value.quantity === null && value.weightKg === null)
      ctx.addIssue({ code: "custom", message: "Quantità o peso obbligatorio" });
  });
export type PreparationAddedLineCommand = z.input<typeof preparationAddedLineInput>;
export type PreparationCatalogItem = {
  id: string;
  name: string | null;
  code: string | null;
  unit: string | null;
};
/** Unità proposte per l'articolo aggiunto: prima quella di vendita del prodotto, poi le altre senza doppioni. */
export function preparationAddUnits(productUnit: string | null | undefined, units: string[]) {
  const seen = new Set<string>();
  return [productUnit ?? "", ...units].flatMap((code) => {
    const clean = code.trim();
    const key = clean.toLocaleLowerCase("it");
    if (!clean || seen.has(key)) return [];
    seen.add(key);
    return [clean];
  });
}

/** Netto = lordo − tara × contenitori. Con netto zero o negativo non si salva. */
export function preparationNet(grossKg: number | null, tareEachKg: number, containers: number) {
  const tareKg = round4(Math.max(0, tareEachKg) * Math.max(1, Math.trunc(containers) || 1));
  if (grossKg === null || !Number.isFinite(grossKg)) return { tareKg, netKg: null, valid: false };
  const netKg = round4(grossKg - tareKg);
  return { tareKg, netKg, valid: netKg > 0 };
}
/** La lettura simulata esiste solo in anteprima: mai sul sito pubblicato. */
export function preparationSimulatedHost(hostname: string) {
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.startsWith("id-preview-") ||
    host.endsWith("-dev.lovable.app") ||
    host.endsWith(".lovableproject.com")
  );
}
export type PreparationWeighButton = {
  kind: "scale" | "hopper";
  id: string;
  name: string;
  /** Tramoggia abbinata al prodotto della riga. */
  preferred: boolean;
  /** Bilancia vera: peso in diretta, mai simulato. */
  live: boolean;
};
/**
 * Pulsanti di lettura nel popup. Una bilancia vera compare ovunque, ma solo se ha una chiave valida, e non usa mai il peso finto.
 * Bilance «prova» e tramogge compaiono solo con la lettura simulata (anteprima).
 */
export function preparationWeighButtons(input: {
  scales: PreparationScale[];
  hoppers: PreparationHopper[];
  productId: string | null;
  simulated: boolean;
}): PreparationWeighButton[] {
  const real = input.scales
    .filter((s) => !s.isTest && s.hasKey === true)
    .map((s) => ({ kind: "scale" as const, id: s.id, name: s.name, preferred: false, live: true }));
  if (!input.simulated) return real;
  const hoppers = input.hoppers.map((h) => ({
    kind: "hopper" as const,
    id: h.id,
    name: h.name,
    preferred: input.productId !== null && h.productId === input.productId,
    live: false,
  }));
  return [
    ...real,
    ...input.scales
      .filter((s) => s.isTest)
      .map((s) => ({ kind: "scale" as const, id: s.id, name: s.name, preferred: false, live: false })),
    ...hoppers.filter((h) => h.preferred),
    ...hoppers.filter((h) => !h.preferred),
  ];
}
/**
 * Le due tare a un tocco accanto al tastierino: prima l'abituale del prodotto, poi le altre nell'ordine di Impostazioni › Tare.
 * Una tara scelta dal foglio «Altre…» prende il posto della seconda.
 */
export function preparationTareSlots(tares: PreparationTare[], defaultId: string | null, pinnedId: string | null): PreparationTare[] {
  const usual = tares.find((t) => t.id === defaultId);
  const ordered = usual ? [usual, ...tares.filter((t) => t.id !== usual.id)] : tares;
  const slots = ordered.slice(0, 2);
  const pinned = pinnedId ? ordered.find((t) => t.id === pinnedId) : undefined;
  if (pinned && !slots.some((t) => t.id === pinned.id)) return slots.length < 2 ? [...slots, pinned] : [slots[0] ?? pinned, pinned];
  return slots;
}
/** Peso finto vicino alla quantità ordinata (più la tara scelta): solo per provare il flusso in anteprima. */
export function preparationSimulatedReading(baseKg: number | null, tareKg: number, random: number) {
  const base = baseKg !== null && baseKg > 0 ? baseKg : 5;
  return Math.round((base * (0.97 + Math.min(1, Math.max(0, random)) * 0.08) + tareKg) * 100) / 100;
}
/** «Lordo … · Tara … · Netto …» per popup, stampa e storico. */
export function preparationWeighingLabel(
  w: Pick<PreparationLineWeighing, "grossKg" | "tareKg"> | null | undefined,
  netKg: number | null,
) {
  if (!w || w.grossKg === null) return null;
  const f = (n: number | null) =>
    n === null ? "—" : new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 }).format(n);
  return `Lordo ${f(w.grossKg)} kg · Tara ${f(w.tareKg ?? 0)} kg · Netto ${f(netKg ?? round4(w.grossKg - (w.tareKg ?? 0)))} kg`;
}
/** Unisce la lettura delle pesate al pacchetto della Preparazione; se manca, la Preparazione funziona come prima. */
export function withPreparationWeighing(bundle: PreparationBundle, raw: unknown): PreparationBundle {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return bundle;
  const data = raw as Partial<PreparationWeighing> & { lines?: Record<string, PreparationLineWeighing> };
  const lines = data.lines ?? {};
  return {
    ...bundle,
    weighing: {
      tares: Array.isArray(data.tares) ? data.tares : [],
      scales: Array.isArray(data.scales) ? data.scales : [],
      hoppers: Array.isArray(data.hoppers) ? data.hoppers : [],
      defaults: data.defaults && typeof data.defaults === "object" ? data.defaults : {},
    },
    orders: bundle.orders.map((o) => ({
      ...o,
      lines: o.lines.map((l) => {
        const w = lines[l.id];
        return w ? { ...l, weighing: w } : l;
      }),
    })),
  };
}

/* ---------- Blocco 3: «Da dove viene» (lotto e fornitore). Solo tracciabilità. ---------- */
const originNumber = (n: number) =>
  new Intl.NumberFormat("it-IT", { maximumFractionDigits: 4 }).format(n);
/** «Garbaglia · L-0412»: fornitore e codice, quello che c'è. */
export function preparationOriginName(o: Pick<PreparationOrigin, "supplierName" | "code">) {
  return [o.supplierName?.trim(), o.code?.trim()].filter(Boolean).join(" · ") || "Provenienza";
}
/** Riassunto sul pulsante: una provenienza per esteso, più di una «2 lotti · A, B». */
export function preparationOriginSummary(origins: PreparationOrigin[] | null | undefined) {
  if (!origins?.length) return null;
  const first = origins[0];
  if (origins.length === 1 && first)
    return `${preparationOriginName(first)}${first.proposed ? " · proposto" : ""}`;
  const names = [...new Set(origins.map((o) => o.supplierName?.trim() || o.code?.trim() || "—"))];
  return `${origins.length} lotti · ${names.join(", ")}`;
}
/** Righe per stampa e Storico: fornitore, codice, quantità se indicata, «proposto» se automatico. */
export function preparationOriginLines(origins: PreparationOrigin[] | null | undefined) {
  return (origins ?? []).map((o) =>
    [
      preparationOriginName(o),
      o.quantity === null || o.quantity === undefined
        ? null
        : `${originNumber(o.quantity)}${o.unit ? ` ${o.unit}` : ""}`,
      o.proposed ? "proposto" : null,
    ]
      .filter(Boolean)
      .join(" · "),
  );
}
/** Lotto proposto: il più vecchio per data di ingresso. */
export function preparationOldestLot(lots: PreparationLot[] | null | undefined) {
  if (!lots?.length) return null;
  return [...lots].sort(
    (a, b) => a.enteredAt.localeCompare(b.enteredAt) || a.id.localeCompare(b.id),
  )[0] ?? null;
}
/** Somma delle quantità indicate diversa dal preparato: solo un avviso, mai un blocco. */
export function preparationOriginMismatch(
  quantities: (number | null)[],
  prepared: number | null,
) {
  const given = quantities.filter((q): q is number => q !== null && Number.isFinite(q));
  if (quantities.length < 2 || !given.length || prepared === null) return null;
  const sum = round4(given.reduce((a, b) => a + b, 0));
  return Math.abs(sum - prepared) > 0.0005 ? { sum, prepared } : null;
}
/** Provenienze lette dal registro (before/after di un evento «lots»). */
export function preparationOriginsFromJson(value: PreparationJson | undefined): PreparationOrigin[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return [];
    const text = (k: string) => (typeof v[k] === "string" ? (v[k] as string) : null);
    return [
      {
        lotId: text("lotId"),
        supplierId: text("supplierId"),
        supplierName: text("supplierName"),
        code: text("code"),
        producer: text("producer"),
        producerLotCode: text("producerLotCode"),
        quantity: typeof v["quantity"] === "number" ? v["quantity"] : null,
        unit: text("unit"),
        proposed: v["proposed"] === true,
        generated: v["generated"] === true,
      },
    ];
  });
}
export const preparationOriginInput = z.object({
  orderId: z.string().uuid(),
  lineId: z.string().uuid(),
  added: z.boolean().default(false),
  lots: z
    .array(
      z.object({
        lotId: z.string().uuid().nullable().default(null),
        supplierId: z.string().uuid().nullable().default(null),
        supplierName: z.string().trim().max(80).nullable().default(null),
        code: z.string().trim().max(40).nullable().default(null),
        quantity: z.number().finite().positive().nullable().default(null),
      }),
    )
    .max(8),
});
export type PreparationOriginCommand = z.input<typeof preparationOriginInput>;
/** Unisce lotti, fornitori e provenienze salvate; se la lettura manca, la Preparazione funziona come prima. */
export function withPreparationOrigins(bundle: PreparationBundle, raw: unknown): PreparationBundle {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return bundle;
  const data = raw as Partial<PreparationOriginData> & { lines?: Record<string, PreparationJson> };
  const lines = data.lines && typeof data.lines === "object" ? data.lines : {};
  const record = <T,>(v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, T[]>) : {};
  return {
    ...bundle,
    origin: {
      lots: record<PreparationLot>(data.lots),
      suppliers: record<PreparationSupplier>(data.suppliers),
      allSuppliers: Array.isArray(data.allSuppliers) ? data.allSuppliers : [],
    },
    orders: bundle.orders.map((o) => ({
      ...o,
      lines: o.lines.map((l) => {
        const origins = preparationOriginsFromJson(lines[l.id]);
        return origins.length ? { ...l, origins } : l;
      }),
    })),
  };
}

export type PreparationDeliveryAddress = {
  kind: "destinazione" | "solo_ordine";
  destination_id?: string | null;
  name?: string | null;
  address?: string | null;
  postcode?: string | null;
  city?: string | null;
  province?: string | null;
  note?: string | null;
};
export type PreparationDestination = { id: string; label: string; address: string; isHeadOffice: boolean };
export const preparationDeliveryInput = z.object({
  orderId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  timeFrom: z.string().nullable(),
  timeTo: z.string().nullable(),
  address: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("originale") }),
    z.object({ kind: z.literal("destinazione"), destinationId: z.string().uuid() }),
    z.object({ kind: z.literal("solo_ordine"), address: z.string().trim().min(1).max(200), postcode: z.string().regex(/^\d{5}$/), city: z.string().trim().min(1).max(100), province: z.string().regex(/^[a-z]{2}$/i), note: z.string().max(500) }),
  ]).nullable(),
});
export type PreparationDeliveryCommand = z.infer<typeof preparationDeliveryInput>;
export function canManagePreparationOrder(order: Pick<PreparationOrder, "canManage" | "status" | "delivered">) {
  return order.canManage === true && order.status === "inviato" && order.delivered !== true;
}
/** Tomorrow in the company's operational time zone; never UTC date truncation. */
export function preparationTomorrow(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const next = new Date(Date.UTC(Number(part("year")), Number(part("month")) - 1, Number(part("day")) + 1));
  return next.toISOString().slice(0, 10);
}
export function preparationAddressLabel(order: Pick<PreparationOrder, "address" | "addressKind">) {
  return order.addressKind === "solo_ordine" ? `Indirizzo solo per quest'ordine: ${order.address ?? "—"}` : order.address ?? "Indirizzo non indicato";
}
