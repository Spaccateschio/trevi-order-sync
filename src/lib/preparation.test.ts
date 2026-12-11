import { describe, expect, it } from "vitest";
import {
  canCompletePreparation,
  canConfirmPreparation,
  isPreparationBacklog,
  preparationDaneaLabel,
  preparationMatchesSearch,
  splitPreparationOrders,
  withDaneaNumbers,
  withDeliveryState,
  parsePreparationQuantity,
  preparationInput,
  preparationStage,
  preparationTakeOnOpen,
  isPreparationMine,
  canReleasePreparation,
  parsePreparationTake,
  preparationStatus,
  parsePreparationStage,
  PREPARATION_STAGES,
  PREPARATION_STAGE_LABEL,
  PREPARATION_STAGE_TONE,
  type PreparationLine,
  type PreparationOrder,
} from "./preparation";

const id = "00000000-0000-4000-8000-000000000001";
const line: PreparationLine = {
  id,
  name: "Pomodori",
  code: "P1",
  requested: 2,
  unit: "cs",
  unitId: id,
  notes: null,
  sellerProductId: null,
  prepared: null,
  weight: null,
  state: "pending",
  version: 0,
  confirmedBy: null,
  confirmedAt: null,
  sourceChanged: false,
};
const order: PreparationOrder = {
  id,
  number: "TEST",
  customer: "Cliente",
  deliveryDate: null,
  timeFrom: null,
  timeTo: null,
  address: null,
  notes: null,
  exportedAt: null,
  status: "inviato",
  sourceSignature: "a".repeat(32),
  version: 0,
  assignedMemberId: id,
  readyAt: null,
  lines: [{ ...line, state: "confirmed", prepared: 2, weight: 11.8 }],
  events: [],
};
const base = {
  orderId: id,
  action: "confirm" as const,
  sourceSignature: "a".repeat(32),
  version: 0,
  itemId: id,
  lineVersion: 0,
  quantity: 2,
  weightKg: 11.8,
};
describe("Preparazione: quantità e peso separati", () => {
  it("mantiene 2 casse preparate e 11,8 kg distinti", () => {
    expect(preparationInput.parse(base)).toMatchObject({ quantity: 2, weightKg: 11.8 });
    expect(canConfirmPreparation(line, "2", "11,8")).toBe(true);
  });
  it("consente la conferma quantità senza peso", () => {
    expect(canConfirmPreparation(line, "2", "")).toBe(true);
    expect(preparationInput.parse({ ...base, weightKg: null }).weightKg).toBeNull();
  });
  it("non conferma quantità zero", () => {
    expect(canConfirmPreparation(line, "0", "")).toBe(false);
    expect(preparationInput.safeParse({ ...base, quantity: 0 }).success).toBe(false);
  });
  it("rifiuta peso zero o negativo", () => {
    expect(canConfirmPreparation(line, "2", "0")).toBe(false);
    expect(preparationInput.safeParse({ ...base, weightKg: -1 }).success).toBe(false);
  });
  it("non inventa quantità quando manca U.M. d'acquisto", () => {
    expect(canConfirmPreparation({ ...line, unitId: null, unit: null }, "2", "11,8")).toBe(false);
  });
  it("mancante non porta quantità o peso", () => {
    expect(preparationInput.safeParse({ ...base, action: "missing" }).success).toBe(false);
    expect(
      preparationInput.parse({ ...base, action: "missing", quantity: null, weightKg: null }),
    ).toMatchObject({ quantity: null, weightKg: null });
  });
  it("richiede versione della riga per confermare", () => {
    expect(preparationInput.safeParse({ ...base, lineVersion: null }).success).toBe(false);
  });
  it("rifiuta numeri non finiti", () => {
    expect(preparationInput.safeParse({ ...base, quantity: Infinity }).success).toBe(false);
    expect(canConfirmPreparation(line, "abc", "11")).toBe(false);
  });
  it("legge la virgola decimale senza trasformare vuoto in zero", () => {
    expect(parsePreparationQuantity("11,8")).toBe(11.8);
    expect(parsePreparationQuantity("")).toBeNull();
  });
});
describe("Preparazione: completamento", () => {
  const members = [{ id, name: "Preparatore" }];
  it("completa solo con preparatore attivo", () => {
    expect(canCompletePreparation(order, members)).toBe(true);
    expect(canCompletePreparation(order, [])).toBe(false);
  });
  it("non completa righe non verificate", () => {
    expect(canCompletePreparation({ ...order, lines: [line] }, members)).toBe(false);
  });
  it("consente mancanti espliciti", () => {
    expect(
      canCompletePreparation({ ...order, lines: [{ ...line, state: "missing" }] }, members),
    ).toBe(true);
  });
  it("non completa dopo modifica ordine originale", () => {
    expect(
      canCompletePreparation(
        { ...order, lines: [{ ...(order.lines[0] as PreparationLine), sourceChanged: true }] },
        members,
      ),
    ).toBe(false);
  });
  it("ordini scaricati non completabili", () => {
    expect(canCompletePreparation({ ...order, exportedAt: "2026-10-18T12:00:00Z" }, members)).toBe(
      false,
    );
  });
  it("ordini pronti non riaperti", () => {
    expect(canCompletePreparation({ ...order, readyAt: "2026-10-18T12:00:00Z" }, members)).toBe(
      false,
    );
  });
});
describe("Preparazione: numero Danea e arretrati (solo presentazione)", () => {
  const withDanea = { ...order, number: "ORD-2026-00031", daneaNumber: 118 };
  it("mostra «N.» solo quando il numero Danea esiste", () => {
    expect(preparationDaneaLabel(withDanea)).toBe("N. 118");
    expect(preparationDaneaLabel({ daneaNumber: null })).toBeNull();
    expect(preparationDaneaLabel({})).toBeNull();
  });
  it("la ricerca trova numero Danea, ORD del cliente e cliente", () => {
    expect(preparationMatchesSearch(withDanea, "118")).toBe(true);
    expect(preparationMatchesSearch(withDanea, "n. 118")).toBe(true);
    expect(preparationMatchesSearch(withDanea, "N.118")).toBe(true);
    expect(preparationMatchesSearch(withDanea, "ord-2026-00031")).toBe(true);
    expect(preparationMatchesSearch(withDanea, "clie")).toBe(true);
    expect(preparationMatchesSearch(withDanea, "999")).toBe(false);
    expect(preparationMatchesSearch(withDanea, "  ")).toBe(true);
  });
  it("arretrato solo se il DDT collegato risulta consegnato, non per la data richiesta", () => {
    // N. 37: ordinato la sera del 30/11 con data 30/11, consegnato il 01/12.
    expect(isPreparationBacklog({ delivered: true, deliveredAt: "2026-12-01T06:36:00Z" })).toBe(true);
    expect(isPreparationBacklog({ delivered: false, deliveredAt: null })).toBe(false);
    expect(isPreparationBacklog({})).toBe(false);
  });
  it("data passata ma non consegnato resta tra i correnti", () => {
    const list = [
      { ...order, id: "a", deliveryDate: "2026-11-28", delivered: false, deliveredAt: null },
      { ...order, id: "b", deliveryDate: "2026-12-05", delivered: true, deliveredAt: "2026-12-01T06:36:00Z" },
      { ...order, id: "c", deliveryDate: null },
    ];
    const { current, backlog } = splitPreparationOrders(list);
    expect(current.map((o) => o.id)).toEqual(["a", "c"]);
    expect(backlog.map((o) => o.id)).toEqual(["b"]);
    expect(list[0]?.status).toBe("inviato");
  });
});
describe("Preparazione: lettura del numero Danea", () => {
  const bundle = {
    companyId: id,
    members: [],
    orders: [
      { ...order, id: "a" },
      { ...order, id: "b" },
    ],
  };
  it("aggiunge solo i numeri esistenti, senza inventarli", async () => {
    const asked: string[][] = [];
    const result = await withDaneaNumbers(bundle, async (ids) => {
      asked.push(ids);
      return [
        { id: "a", danea_number: 42 },
        { id: "b", danea_number: null },
      ];
    });
    expect(asked).toEqual([["a", "b"]]);
    expect(result.orders.map((o) => o.daneaNumber)).toEqual([42, null]);
    expect(result.orders[0]?.number).toBe("TEST");
  });
  it("se la lettura fallisce l'elenco resta disponibile", async () => {
    const result = await withDaneaNumbers(bundle, async () => {
      throw new Error("denied");
    });
    expect(result.orders.map((o) => o.daneaNumber)).toEqual([null, null]);
  });
});
describe("Preparazione: stato di consegna dal DDT", () => {
  const bundle = {
    companyId: id,
    members: [],
    orders: [
      { ...order, id: "a" },
      { ...order, id: "b" },
      { ...order, id: "c" },
    ],
  };
  it("consegnato solo con consegna_stato «consegnato»", async () => {
    const result = await withDeliveryState(bundle, async () => [
      { order_id: "a", consegna_stato: "consegnato", consegna_at: "2026-12-01T06:36:00Z" },
      { order_id: "b", consegna_stato: "non_consegnato", consegna_at: "2026-12-01T07:00:00Z" },
    ]);
    expect(result.orders.map((o) => o.delivered)).toEqual([true, false, false]);
    expect(result.orders[0]?.deliveredAt).toBe("2026-12-01T06:36:00Z");
  });
  it("se la lettura fallisce nessun ordine diventa arretrato", async () => {
    const result = await withDeliveryState(bundle, async () => {
      throw new Error("denied");
    });
    expect(splitPreparationOrders(result.orders).backlog).toEqual([]);
  });
});

describe("Preparazione: passaggio condiviso (Da preparare / In lavorazione / Pronti)", () => {
  const fresh: PreparationOrder = { ...order, assignedMemberId: null, lines: [line] };
  it("usa il passaggio calcolato dal database, senza ricalcolarlo", () => {
    // Ordine con DDT in Incassi: il database dice «pronto» anche senza ready_at.
    expect(preparationStage({ ...fresh, stage: "pronto", hasDdt: true })).toBe("pronto");
    expect(preparationStatus({ ...fresh, stage: "pronto", hasDdt: true })).toBe("Pronti");
    expect(preparationStage({ ...order, stage: "da_preparare" })).toBe("da_preparare");
    expect(preparationStage({ ...fresh, stage: "in_lavorazione" })).toBe("in_lavorazione");
  });
  it("senza passaggio dal database non ricostruisce una scheda dai dati locali", () => {
    expect(preparationStage(fresh)).toBeNull();
    expect(preparationStage({ ...fresh, hasDdt: true })).toBeNull();
    expect(preparationStage({ ...fresh, readyAt: "2026-12-03T05:00:00Z" })).toBeNull();
    expect(preparationStage({ ...fresh, assignedMemberId: id })).toBeNull();
    expect(preparationStage({ ...fresh, lines: [{ ...line, state: "missing" }] })).toBeNull();
  });
  it("un passaggio sconosciuto richiede una nuova lettura, non diventa Da preparare", () => {
    expect(preparationStage({ ...fresh, stage: "sconosciuto" })).toBeNull();
  });
  it("lo scarico in Danea è solo un'etichetta: non cambia il passaggio", () => {
    expect(preparationStage({ ...fresh, stage: "da_preparare", exportedAt: "2026-12-03T05:00:00Z" } as PreparationOrder)).toBe("da_preparare");
  });
  it("ogni passaggio ha etichetta e colore propri", () => {
    expect(PREPARATION_STAGES.map((s) => PREPARATION_STAGE_LABEL[s])).toEqual(["Da preparare", "In lavorazione", "Pronti"]);
    expect(new Set(PREPARATION_STAGES.map((s) => PREPARATION_STAGE_TONE[s].badge)).size).toBe(3);
    expect(parsePreparationStage("pronto")).toBe("pronto");
    expect(parsePreparationStage(undefined)).toBeNull();
  });
});

describe("Preparazione: presa entrando nell'ordine e rilascio", () => {
  const fresh: PreparationOrder = { ...order, assignedMemberId: null, lines: [line], stage: "da_preparare" };
  const other = "00000000-0000-4000-8000-000000000002";
  it("non prende un ordine se lo stato manca o non è riconosciuto", () => {
    expect(preparationTakeOnOpen({ ...fresh, stage: null })).toBe(false);
    expect(preparationTakeOnOpen({ ...fresh, stage: "sconosciuto" })).toBe(false);
  });
  it("entrare prende solo un ordine non preso e non pronto", () => {
    expect(preparationTakeOnOpen(fresh)).toBe(true);
    expect(preparationTakeOnOpen({ ...fresh, exportedAt: "2026-12-03T05:00:00Z" } as PreparationOrder)).toBe(true); // anche scaricato da Danea
    expect(preparationTakeOnOpen({ ...fresh, stage: "in_lavorazione" })).toBe(true); // rilasciato con righe lavorate
    expect(preparationTakeOnOpen({ ...fresh, assignedMemberId: other, stage: "in_lavorazione" })).toBe(false);
    expect(preparationTakeOnOpen({ ...fresh, stage: "pronto", hasDdt: true })).toBe(false);
    expect(preparationTakeOnOpen({ ...fresh, status: "consegnato" })).toBe(false);
  });
  it("prepara solo chi ha preso l'ordine", () => {
    expect(isPreparationMine({ assignedMemberId: id }, id)).toBe(true);
    expect(isPreparationMine({ assignedMemberId: other }, id)).toBe(false);
    expect(isPreparationMine({ assignedMemberId: null }, id)).toBe(false);
    expect(isPreparationMine({ assignedMemberId: null }, null)).toBe(false);
  });
  it("rilascia chi ha preso l'ordine o un amministratore, mai un ordine pronto o non preso", () => {
    const taken = { assignedMemberId: other, readyAt: null };
    expect(canReleasePreparation(taken, { actorMemberId: other, actorIsAdmin: false })).toBe(true);
    expect(canReleasePreparation(taken, { actorMemberId: id, actorIsAdmin: true })).toBe(true);
    expect(canReleasePreparation(taken, { actorMemberId: id, actorIsAdmin: false })).toBe(false);
    expect(canReleasePreparation({ ...taken, readyAt: "2026-12-03T05:00:00Z" }, { actorMemberId: other, actorIsAdmin: true })).toBe(false);
    expect(canReleasePreparation({ assignedMemberId: null, readyAt: null }, { actorMemberId: id, actorIsAdmin: true })).toBe(false);
  });
  it("legge l'esito della presa senza inventare un successo", () => {
    expect(parsePreparationTake({ result: "taken" })).toEqual({ result: "taken", name: null });
    expect(parsePreparationTake({ result: "taken_by_other", name: "Mario Rossi" })).toEqual({ result: "taken_by_other", name: "Mario Rossi" });
    expect(parsePreparationTake(null).result).toBe("ready");
  });
});
