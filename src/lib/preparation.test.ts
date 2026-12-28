import { describe, expect, it } from "vitest";
import {
  preparationOriginSummary,
  preparationOriginLines,
  preparationOriginsFromJson,
  preparationOldestLot,
  preparationOriginMismatch,
  withPreparationOrigins,
  type PreparationOrigin,
  type PreparationBundle,
  normalizePreparationUnit,
  preparationFieldMode,
  preparationWeightSuffices,
  validPreparationAmounts,
  preparationShortfall,
  preparationCardStatus,
  preparationCardTone,
  preparationIncompleteLines,
  preparationKeypad,
  preparationMissingAmount,
  preparationNeedsWeight,
  preparationPreviousValue,
  preparationSum,
  validPreparationEntry,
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
  preparationNet,
  preparationSimulatedHost,
  preparationWeighButtons,
  preparationWeighingLabel,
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
  // Decisione di Andrea (28/12): un ordine scaricato in Danea resta modificabile in Preparazione.
  it("ordini scaricati restano completabili", () => {
    expect(canCompletePreparation({ ...order, exportedAt: "2026-10-18T12:00:00Z" }, members)).toBe(
      true,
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
    expect(isPreparationBacklog({ delivered: true, deliveredAt: "2026-12-01T06:36:00Z" })).toBe(
      true,
    );
    expect(isPreparationBacklog({ delivered: false, deliveredAt: null })).toBe(false);
    expect(isPreparationBacklog({})).toBe(false);
  });
  it("data passata ma non consegnato resta tra i correnti", () => {
    const list = [
      { ...order, id: "a", deliveryDate: "2026-11-28", delivered: false, deliveredAt: null },
      {
        ...order,
        id: "b",
        deliveryDate: "2026-12-05",
        delivered: true,
        deliveredAt: "2026-12-01T06:36:00Z",
      },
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
    expect(
      preparationStage({
        ...fresh,
        stage: "da_preparare",
        exportedAt: "2026-12-03T05:00:00Z",
      } as PreparationOrder),
    ).toBe("da_preparare");
  });
  it("ogni passaggio ha etichetta e colore propri", () => {
    expect(PREPARATION_STAGES.map((s) => PREPARATION_STAGE_LABEL[s])).toEqual([
      "Da preparare",
      "In lavorazione",
      "Pronti",
    ]);
    expect(new Set(PREPARATION_STAGES.map((s) => PREPARATION_STAGE_TONE[s].badge)).size).toBe(3);
    expect(parsePreparationStage("pronto")).toBe("pronto");
    expect(parsePreparationStage(undefined)).toBeNull();
  });
});

describe("Preparazione: presa entrando nell'ordine e rilascio", () => {
  const fresh: PreparationOrder = {
    ...order,
    assignedMemberId: null,
    lines: [line],
    stage: "da_preparare",
  };
  const other = "00000000-0000-4000-8000-000000000002";
  it("non prende un ordine se lo stato manca o non è riconosciuto", () => {
    expect(preparationTakeOnOpen({ ...fresh, stage: null })).toBe(false);
    expect(preparationTakeOnOpen({ ...fresh, stage: "sconosciuto" })).toBe(false);
  });
  it("entrare prende solo un ordine non preso e non pronto", () => {
    expect(preparationTakeOnOpen(fresh)).toBe(true);
    expect(
      preparationTakeOnOpen({ ...fresh, exportedAt: "2026-12-03T05:00:00Z" } as PreparationOrder),
    ).toBe(true); // anche scaricato da Danea
    expect(preparationTakeOnOpen({ ...fresh, stage: "in_lavorazione" })).toBe(true); // rilasciato con righe lavorate
    expect(
      preparationTakeOnOpen({ ...fresh, assignedMemberId: other, stage: "in_lavorazione" }),
    ).toBe(false);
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
    expect(
      canReleasePreparation(
        { ...taken, readyAt: "2026-12-03T05:00:00Z" },
        { actorMemberId: other, actorIsAdmin: true },
      ),
    ).toBe(false);
    expect(
      canReleasePreparation(
        { assignedMemberId: null, readyAt: null },
        { actorMemberId: id, actorIsAdmin: true },
      ),
    ).toBe(false);
  });
  it("legge l'esito della presa senza inventare un successo", () => {
    expect(parsePreparationTake({ result: "taken" })).toEqual({ result: "taken", name: null });
    expect(parsePreparationTake({ result: "taken_by_other", name: "Mario Rossi" })).toEqual({
      result: "taken_by_other",
      name: "Mario Rossi",
    });
    expect(parsePreparationTake(null).result).toBe("ready");
  });
});

describe("card della preparazione (passo 1)", () => {
  const row = (
    state: "pending" | "confirmed" | "missing",
    prepared: number | null,
    requested: number | null = 8,
  ) => ({
    state,
    prepared,
    requested,
    unit: "kg",
  });
  it("blu da completare, giallo parziale, verde completato anche oltre l'ordinato, grigio non disponibile", () => {
    expect(preparationCardTone(row("pending", null))).toBe("todo");
    expect(preparationCardTone(row("confirmed", 6))).toBe("partial");
    expect(preparationCardTone(row("confirmed", 8))).toBe("done");
    expect(preparationCardTone(row("confirmed", 9.5))).toBe("done");
    expect(preparationCardTone(row("missing", null))).toBe("unavailable");
  });
  it("scrive i testi richiesti nella stessa unità dell'ordine", () => {
    expect(preparationCardStatus(row("pending", null))).toBe("Da completare: 8 kg");
    expect(preparationCardStatus(row("confirmed", 6))).toBe("Preparati 6 · mancano 2 kg");
    expect(preparationCardStatus(row("confirmed", 8))).toBe("Completato: 8 kg");
    expect(preparationCardStatus(row("missing", null))).toBe("Non disponibile");
  });
  it("il mancante non è mai negativo e resta esatto con i decimali", () => {
    expect(preparationMissingAmount(row("confirmed", 9))).toBe(0);
    expect(preparationMissingAmount(row("confirmed", 0.1, 0.3))).toBe(0.2);
    expect(preparationMissingAmount(row("pending", null))).toBe(8);
  });
  it("tastierino: una sola virgola, cancella, massimo 4 decimali", () => {
    expect(preparationKeypad("", ",")).toBe("0,");
    expect(preparationKeypad("1,5", ",")).toBe("1,5");
    expect(preparationKeypad("12", "back")).toBe("1");
    expect(preparationKeypad("0", "7")).toBe("7");
    expect(preparationKeypad("1,2345", "6")).toBe("1,2345");
  });
  it("la somma avviene solo su richiesta e mostra il totale: 6 + 2 = 8", () => {
    expect(preparationSum(6, "2")).toBe(8);
    expect(preparationSum(0.1, "0,2")).toBe(0.3);
    expect(preparationSum(6, "")).toBeNull();
  });
  it("«Prima: 6 → 8» nasce solo da una correzione o da una somma dichiarata", () => {
    const event = (action: string, before: number | null, after: number) => ({
      id: action,
      itemId: "riga",
      action,
      actorUserId: "u",
      actor: "Operatore",
      assignedMemberId: null,
      before: before === null ? null : { prepared_quantity: before },
      after: { prepared_quantity: after },
      at: "2030-01-01T10:00:00Z",
    });
    expect(preparationPreviousValue({ events: [event("add", 6, 8)] }, "riga")).toEqual({
      before: 6,
      after: 8,
      action: "add",
    });
    expect(preparationPreviousValue({ events: [event("correct", 6, 5)] }, "riga")).toMatchObject({
      before: 6,
      after: 5,
    });
    expect(preparationPreviousValue({ events: [event("confirm", null, 6)] }, "riga")).toBeNull();
    expect(
      preparationPreviousValue({ events: [event("confirm", null, 6), event("add", 6, 8)] }, "riga"),
    ).toBeNull();
  });
  it("alla chiusura elenca solo i prodotti non completati, mai i non disponibili", () => {
    const line = (
      id: string,
      state: "pending" | "confirmed" | "missing",
      prepared: number | null,
    ) => ({
      id,
      name: id,
      code: null,
      requested: 8,
      unitId: "u",
      unit: "kg",
      notes: null,
      sellerProductId: null,
      prepared,
      weight: null,
      state,
      version: 1,
      confirmedBy: null,
      confirmedAt: null,
      sourceChanged: false,
    });
    const found = preparationIncompleteLines({
      lines: [
        line("pieno", "confirmed", 8),
        line("parziale", "confirmed", 6),
        line("vuoto", "pending", null),
        line("assente", "missing", null),
      ],
    });
    expect(found.map((x) => [x.line.id, x.missing])).toEqual([
      ["parziale", 2],
      ["vuoto", 8],
    ]);
  });
  it("il peso serve solo se il prezzo è in un'altra unità", () => {
    expect(preparationNeedsWeight({ unit: "pz", priceUnit: "kg" })).toBe(true);
    expect(preparationNeedsWeight({ unit: "kg", priceUnit: "KG" })).toBe(false);
    expect(preparationNeedsWeight({ unit: "pz", priceUnit: null })).toBe(false);
  });
  it("correzione e somma richiedono riga, versione e quantità; la chiusura forzata no", () => {
    const base = {
      orderId: "11111111-1111-4111-8111-111111111111",
      sourceSignature: "a".repeat(32),
      version: 1,
      itemId: "22222222-2222-4222-8222-222222222222",
      lineVersion: 1,
    };
    expect(preparationInput.safeParse({ ...base, action: "add", quantity: 2 }).success).toBe(true);
    expect(preparationInput.safeParse({ ...base, action: "correct" }).success).toBe(false);
    expect(preparationInput.safeParse({ ...base, action: "restore" }).success).toBe(true);
    expect(
      preparationInput.safeParse({
        ...base,
        action: "ready_incomplete",
        itemId: null,
        lineVersion: null,
      }).success,
    ).toBe(true);
  });
});

describe("dettaglio della card: non blocca mai", () => {
  it("basta la U.M. scritta e una quantità valida, senza id della U.M. né quantità ordinata", () => {
    expect(validPreparationEntry("cs", "2", "")).toBe(true);
    expect(validPreparationEntry("kg", "4,5", "")).toBe(true);
  });
  it("senza U.M. scritta o scelta non si salva; quantità zero o vuota nemmeno", () => {
    expect(validPreparationEntry(null, "2", "")).toBe(false);
    expect(validPreparationEntry("  ", "2", "")).toBe(false);
    expect(validPreparationEntry("cs", "0", "")).toBe(false);
    expect(validPreparationEntry("cs", "", "")).toBe(false);
  });
  it("la U.M. scelta viaggia solo con una quantità", () => {
    const base = {
      orderId: "a7000000-0000-4000-8000-000000000006",
      sourceSignature: "a".repeat(32),
      version: 0,
      itemId: "a7000000-0000-4000-8000-000000000007",
      lineVersion: 0,
    };
    expect(
      preparationInput.parse({ ...base, action: "confirm", quantity: 3, unitCode: "cs" }).unitCode,
    ).toBe("cs");
    expect(preparationInput.safeParse({ ...base, action: "missing", unitCode: "cs" }).success).toBe(
      false,
    );
  });
});

describe("Blocco 1: unità ed esiti", () => {
  it.each([
    ["cassa", "cs"],
    ["pz", "n"],
    ["pezzo", "n"],
    ["nr", "n"],
    ["mazzo", "mz"],
    ["confezione", "conf"],
    [" KG ", "kg"],
    ["g", "g"],
  ])("normalizza %s in %s solo per confronto", (input, output) => {
    expect(normalizePreparationUnit(input)).toBe(output);
  });
  it.each([
    ["cassa", "cs", "same"],
    ["pz", "pezzo", "same"],
    ["mazzo", "mz", "same"],
    ["kg", "kg", "weight"],
    ["g", "kg", "weight"],
    ["n", "kg", "count-weight"],
    ["pz", "mazzo", "sale-unit"],
    ["kg", "cassa", "sale-unit"],
    ["kg", null, "weight"],
  ])("campi %s/%s: %s", (order, sale, mode) => {
    expect(preparationFieldMode(order, sale)).toBe(mode);
  });
  it("nessuna tolleranza: uguale o sopra chiude, sotto chiede", () => {
    expect(preparationShortfall(5, 5, "weight")).toBe(0);
    expect(preparationShortfall(5, 6, "weight")).toBe(0);
    expect(preparationShortfall(5, 4.9999, "weight")).toBe(0.0001);
    expect(preparationShortfall(5, 4.99999, "weight")).toBeGreaterThan(0);
  });
  it("senza conversione non confronta pz e mazzi", () => {
    expect(preparationShortfall(3, 2, "sale-unit")).toBeNull();
    expect(
      preparationCardTone({
        state: "confirmed",
        prepared: 2,
        requested: 3,
        unit: "mazzo",
        orderUnit: "pz",
        priceUnit: "mz",
      }),
    ).toBe("done");
  });
  it("mele n/kg senza peso restano parziali", () => {
    const row = {
      state: "confirmed" as const,
      prepared: 3,
      requested: 3,
      unit: "n",
      priceUnit: "kg",
      weight: null,
    };
    expect(preparationCardTone(row)).toBe("partial");
    expect(preparationCardTone({ ...row, weight: 0.6 })).toBe("done");
  });
  it("riprendo e sostituisco restano fra i mancanti, finito no", () => {
    const row = {
      ...line,
      state: "confirmed" as const,
      requested: 5,
      prepared: 2,
      unit: "kg",
      priceUnit: "kg",
      sourceChanged: false,
    };
    expect(
      preparationIncompleteLines({
        lines: [
          { ...row, outcome: "resume" },
          { ...row, outcome: "replace" },
          { ...row, outcome: "finished" },
        ],
      }).map((x) => x.line.outcome),
    ).toEqual(["resume", "replace"]);
    expect(preparationCardTone({ ...row, outcome: "finished" })).toBe("finished");
    expect(preparationCardStatus({ ...row, outcome: "finished" })).toBe(
      "Non ne ho altro · dati 2 kg",
    );
  });
  it("X senza quantità può salvare gli esiti senza inventare zero", () => {
    const cmd = { ...base, quantity: null, weightKg: null };
    for (const action of ["finish", "resume", "replace"] as const)
      expect(preparationInput.parse({ ...cmd, action }).quantity).toBeNull();
    expect(
      preparationInput.parse({ ...cmd, action: "finish", notifyCustomer: true }).notifyCustomer,
    ).toBe(true);
  });
  it("quantità ordinata mancante resta parziale", () => {
    expect(
      preparationCardTone({
        ...line,
        state: "confirmed",
        requested: null,
        prepared: 4,
        unit: "kg",
      }),
    ).toBe("partial");
  });
});

describe("Dati mancanti non bloccano il lavoro", () => {
  it("una quantità senza sigla è salvabile e resta parziale", () => {
    expect(preparationInput.parse({ ...base, unitCode: null, weightKg: null }).quantity).toBe(2);
    expect(preparationCardTone({ ...line, state: "confirmed", prepared: 2, unit: null })).toBe(
      "partial",
    );
    expect(
      preparationCardStatus({ ...line, state: "confirmed", prepared: 2, unit: null }),
    ).toContain("Unità non indicata");
  });
});

import {
  preparationAddUnits,
  preparationAddedLineInput,
  preparationCloseInput,
  preparationCloseNotices,
  preparationCloseRows,
  preparationDefaultCloseReason,
} from "./preparation";

describe("chiusura: cosa dico al cliente", () => {
  const base: PreparationLine = { ...line, state: "pending", prepared: null, requested: 5, unit: "kg" };
  const rows = preparationCloseRows({
    lines: [
      { ...base, id: "a", state: "confirmed", prepared: 5 },
      { ...base, id: "b", state: "confirmed", prepared: 3 },
      { ...base, id: "c", state: "confirmed", prepared: 3, outcome: "finished", customerNotifiedAt: "2026-12-26T10:00:00Z" },
      { ...base, id: "d", state: "missing" },
      { ...base, id: "e", outcome: "replace" },
      { ...base, id: "f", added: true },
    ],
  });
  it("elenca tutto ciò che non è completo, comprese le righe finite e non disponibili", () => {
    expect(rows.map((r) => r.line.id)).toEqual(["b", "c", "d", "e", "f"]);
    expect(rows.find((r) => r.line.id === "b")?.status).toBe("Mancano 2 kg");
  });
  it("propone il motivo solo quando l'esito lo dice già", () => {
    expect(rows.map((r) => r.defaultReason)).toEqual([
      null,
      "finito_oggi",
      "non_disponibile",
      "sostituito",
      null,
    ]);
    expect(preparationDefaultCloseReason({ ...base, state: "confirmed", prepared: 1 })).toBeNull();
  });
  it("«Avvisa il cliente» è attivo in partenza e la riga già avvisata non si ripete", () => {
    const notices = preparationCloseNotices(rows, {});
    expect(notices.map((n) => n.itemId)).toEqual(["b", "d", "e", "f"]);
    expect(notices.find((n) => n.itemId === "f")?.added).toBe(true);
    expect(notices.find((n) => n.itemId === "d")?.reason).toBe("non_disponibile");
  });
  it("riga spenta esclusa; «Altro» porta il testo, gli altri motivi no", () => {
    const notices = preparationCloseNotices(rows, {
      b: { notify: false, reason: "arriva_domani", text: "" },
      d: { notify: true, reason: "altro", text: "  Grandine  " },
      e: { notify: true, reason: "arriva_domani", text: "ignorato" },
    });
    expect(notices.map((n) => [n.itemId, n.reason, n.text])).toEqual([
      ["d", "altro", "Grandine"],
      ["e", "arriva_domani", null],
      ["f", null, null],
    ]);
  });
  it("valida motivi e lunghezze", () => {
    const input = { orderId: id, sourceSignature: "a".repeat(32), version: 1, notices: [], message: "" };
    expect(preparationCloseInput.safeParse(input).success).toBe(true);
    expect(
      preparationCloseInput.safeParse({
        ...input,
        notices: [{ itemId: id, added: false, reason: "inventato", text: null }],
      }).success,
    ).toBe(false);
    expect(preparationCloseInput.safeParse({ ...input, message: "x".repeat(501) }).success).toBe(false);
  });
});

describe("articolo aggiunto dal fornitore", () => {
  const input = { orderId: id, sourceSignature: "a".repeat(32) };
  it("l'aggiunta richiede prodotto e quantità maggiore di zero", () => {
    expect(preparationAddedLineInput.safeParse({ ...input, action: "create", productId: id, quantity: 2, unitCode: "kg" }).success).toBe(true);
    expect(preparationAddedLineInput.safeParse({ ...input, action: "create", productId: id }).success).toBe(false);
    expect(preparationAddedLineInput.safeParse({ ...input, action: "create", quantity: 2 }).success).toBe(false);
    expect(preparationAddedLineInput.safeParse({ ...input, action: "create", productId: id, quantity: 0 }).success).toBe(false);
  });
  it("le altre azioni richiedono riga e versione", () => {
    expect(preparationAddedLineInput.safeParse({ ...input, action: "remove" }).success).toBe(false);
    expect(preparationAddedLineInput.safeParse({ ...input, action: "remove", lineId: id, lineVersion: 0 }).success).toBe(true);
  });
  it("propone prima l'unità di vendita del prodotto, senza doppioni", () => {
    expect(preparationAddUnits("kg", ["cs", "KG", "pz"])).toEqual(["kg", "cs", "pz"]);
    expect(preparationAddUnits(null, ["cs"])).toEqual(["cs"]);
  });
  it("la riga aggiunta incompleta resta tra i prodotti non completati", () => {
    const added: PreparationLine = { ...line, id: "x", added: true, state: "pending", prepared: null, requested: 2, unit: "kg" };
    expect(preparationIncompleteLines({ lines: [added] }).map((r) => r.line.id)).toEqual(["x"]);
  });
});

describe("Preparazione blocco 2: tara, bilance e tramogge", () => {
  it("netto = lordo − tara × contenitori", () => {
    expect(preparationNet(10, 0.5, 2)).toEqual({ tareKg: 1, netKg: 9, valid: true });
    expect(preparationNet(12.4, 1.2, 1)).toEqual({ tareKg: 1.2, netKg: 11.2, valid: true });
    expect(preparationNet(10, 0, 1)).toEqual({ tareKg: 0, netKg: 10, valid: true });
  });
  it("netto zero o negativo non si salva", () => {
    expect(preparationNet(1, 0.5, 2).valid).toBe(false);
    expect(preparationNet(1, 0.5, 3)).toMatchObject({ netKg: -0.5, valid: false });
    expect(preparationNet(null, 0.5, 2)).toEqual({ tareKg: 1, netKg: null, valid: false });
  });
  it("la lettura simulata esiste solo in anteprima, mai sul sito pubblicato", () => {
    expect(preparationSimulatedHost("id-preview-38--abc.lovable.app")).toBe(true);
    expect(preparationSimulatedHost("localhost")).toBe(true);
    expect(preparationSimulatedHost("suitefficio.com")).toBe(false);
    expect(preparationSimulatedHost("www.suitefficio.com")).toBe(false);
    expect(preparationSimulatedHost("trevi-order-sync.lovable.app")).toBe(false);
  });
  const scale = (n: number) => ({ id: `s${n}`, name: `Bilancia ${n}`, isTest: true });
  const hoppers = [
    { id: "h1", name: "Tram.1", productId: "p1" },
    { id: "h2", name: "Tram.2", productId: "p2" },
  ];
  it("nessuna bilancia e nessuna tramoggia attiva: nessun pulsante", () => {
    expect(preparationWeighButtons({ scales: [], hoppers: [], productId: null, simulated: true })).toEqual([]);
  });
  it("un pulsante per ogni bilancia e per ogni tramoggia attiva", () => {
    expect(preparationWeighButtons({ scales: [scale(1)], hoppers: [], productId: null, simulated: true }).map((b) => b.name)).toEqual(["Bilancia 1"]);
    expect(
      preparationWeighButtons({ scales: [scale(1), scale(2)], hoppers, productId: null, simulated: true }).map((b) => `${b.kind}:${b.name}`),
    ).toEqual(["scale:Bilancia 1", "scale:Bilancia 2", "hopper:Tram.1", "hopper:Tram.2"]);
  });
  it("la tramoggia del prodotto è la prima ed è evidenziata", () => {
    const buttons = preparationWeighButtons({ scales: [], hoppers, productId: "p2", simulated: true });
    expect(buttons.map((b) => [b.name, b.preferred])).toEqual([["Tram.2", true], ["Tram.1", false]]);
  });
  it("sul sito pubblicato i pulsanti non compaiono anche se bilance e tramogge esistono", () => {
    expect(preparationWeighButtons({ scales: [scale(1)], hoppers, productId: "p1", simulated: false })).toEqual([]);
  });
  it("il comando accetta lordo, tara e provenienza facoltativi", () => {
    const command = {
      orderId: "11111111-1111-4111-8111-111111111111",
      action: "confirm" as const,
      sourceSignature: "a".repeat(32),
      version: 1,
      itemId: "11111111-1111-4111-8111-111111111111",
      lineVersion: 0,
      quantity: 9,
      weightKg: 9,
    };
    expect(preparationInput.parse(command)).toMatchObject({ grossKg: null, tareKg: null, sourceKind: null });
    expect(
      preparationInput.parse({ ...command, grossKg: 10, tareKg: 1, containers: 2, sourceKind: "hopper", sourceId: command.itemId, sourceEdited: true }),
    ).toMatchObject({ grossKg: 10, tareKg: 1, containers: 2, sourceKind: "hopper", sourceEdited: true });
    expect(preparationInput.safeParse({ ...command, grossKg: 10, tareKg: -1 }).success).toBe(false);
  });
  it("lordo, tara e netto in una riga per popup, stampa e storico", () => {
    expect(preparationWeighingLabel({ grossKg: 10, tareKg: 1 }, 9)).toBe("Lordo 10 kg · Tara 1 kg · Netto 9 kg");
    expect(preparationWeighingLabel(null, 9)).toBeNull();
  });
});

describe("Blocco 3 · Da dove viene", () => {
  const origin = (o: Partial<PreparationOrigin>): PreparationOrigin => ({
    lotId: null,
    supplierId: null,
    supplierName: null,
    code: null,
    quantity: null,
    proposed: false,
    ...o,
  });
  it("riconosce il codice di riferimento creato dall'app quando manca il lotto", () => {
    const [o] = preparationOriginsFromJson([
      { supplierName: "Belmonte", code: "R-261226-001", generated: true },
    ]);
    expect(o?.generated).toBe(true);
    expect(preparationOriginLines(o ? [o] : [])).toEqual(["Belmonte · R-261226-001"]);
  });
  it("riassume una provenienza con fornitore e codice", () => {
    expect(preparationOriginSummary([origin({ supplierName: "Garbaglia", code: "L-0412" })])).toBe(
      "Garbaglia · L-0412",
    );
  });
  it("distingue il lotto proposto in automatico da quello scelto", () => {
    expect(
      preparationOriginSummary([origin({ supplierName: "Garbaglia", code: "L-0412", proposed: true })]),
    ).toBe("Garbaglia · L-0412 · proposto");
    expect(
      preparationOriginLines([origin({ supplierName: "Garbaglia", code: "L-0412", proposed: true })]),
    ).toEqual(["Garbaglia · L-0412 · proposto"]);
  });
  it("riassume due lotti di due fornitori", () => {
    expect(
      preparationOriginSummary([
        origin({ supplierName: "Garbaglia", code: "L-0412", quantity: 4 }),
        origin({ supplierName: "Belmonte", code: "L-0419", quantity: 2 }),
      ]),
    ).toBe("2 lotti · Garbaglia, Belmonte");
  });
  it("senza provenienza non mostra nulla", () => {
    expect(preparationOriginSummary([])).toBeNull();
    expect(preparationOriginLines(undefined)).toEqual([]);
  });
  it("stampa quantità e unità quando sono indicate", () => {
    expect(
      preparationOriginLines([origin({ supplierName: "Belmonte", code: "L-0419", quantity: 2.5, unit: "kg" })]),
    ).toEqual(["Belmonte · L-0419 · 2,5 kg"]);
  });
  it("propone il lotto più vecchio", () => {
    const lot = (id: string, enteredAt: string) => ({ id, supplierId: null, supplierName: null, code: id, enteredAt });
    expect(preparationOldestLot([lot("b", "2026-12-24T08:00:00Z"), lot("a", "2026-12-22T08:00:00Z")])?.id).toBe("a");
    expect(preparationOldestLot([])).toBeNull();
  });
  it("segnala la somma diversa dal preparato senza bloccare", () => {
    expect(preparationOriginMismatch([3, 2], 6)).toEqual({ sum: 5, prepared: 6 });
    expect(preparationOriginMismatch([4, 2], 6)).toBeNull();
  });
  it("un solo lotto o nessuna quantità: nessun avviso", () => {
    expect(preparationOriginMismatch([null], 6)).toBeNull();
    expect(preparationOriginMismatch([null, null], 6)).toBeNull();
    expect(preparationOriginMismatch([3, 2], null)).toBeNull();
  });
  it("legge le provenienze salvate e resta utilizzabile se la lettura manca", () => {
    const bundle = {
      companyId: "c",
      members: [],
      orders: [{ lines: [{ id: "l1" }, { id: "l2" }] }],
    } as unknown as PreparationBundle;
    expect(withPreparationOrigins(bundle, null)).toBe(bundle);
    const merged = withPreparationOrigins(bundle, {
      lines: { l1: [{ supplierName: "Garbaglia", code: "L-0412", proposed: true, quantity: null }] },
      lots: {},
      suppliers: {},
      allSuppliers: [],
    });
    expect(merged.orders[0]?.lines[0]?.origins?.[0]?.proposed).toBe(true);
    expect(merged.orders[0]?.lines[1]?.origins).toBeUndefined();
  });
});


describe("Ordini a pezzi e casse evasi in kg: basta il peso", () => {
  it.each(["pz", "n", "cassa", "cs"])("conferma %s/kg senza quantità preparata", (unit) => {
    const row: PreparationLine = { ...line, unit, orderUnit: unit, priceUnit: "kg", requested: 6, prepared: null, weight: 9.15, state: "confirmed" };
    expect(preparationWeightSuffices(unit, "kg")).toBe(true);
    expect(validPreparationAmounts(unit, "kg", null, 9.15)).toBe(true);
    expect(preparationCardTone(row)).toBe("done");
    expect(preparationMissingAmount(row)).toBeNull();
    expect(preparationIncompleteLines({ lines: [row] })).toEqual([]);
    expect(canConfirmPreparation({ ...row, state: "pending" }, "", "9,15")).toBe(true);
    for (const action of ["confirm", "correct", "add"] as const) {
      const saved = preparationInput.parse({ ...base, action, quantity: null, weightKg: 9.15 });
      expect(saved.quantity).toBeNull();
      expect(saved.weightKg).toBe(9.15);
    }
  });
  it("il peso basta anche con quantità inferiore all'ordinato, senza confrontare kg e casse", () => {
    const row: PreparationLine = { ...line, unit: "cs", priceUnit: "kg", requested: 6, prepared: 2, weight: 9.15, state: "confirmed" };
    expect(preparationCardTone(row)).toBe("done");
    expect(preparationMissingAmount(row)).toBeNull();
  });
  it.each([null, 0, -1, NaN, Infinity])("senza peso valido (%s) non conferma senza quantità", (weight) => {
    expect(validPreparationAmounts("cs", "kg", null, weight)).toBe(false);
  });
  it("il netto non positivo blocca la conferma anche con lordo positivo", () => {
    const net = preparationNet(1, 2, 1);
    expect(validPreparationAmounts("pz", "kg", null, net.netKg, net.valid)).toBe(false);
  });
  it("non estende la regola a kg/kg, pezzi/pezzi o vendita in g", () => {
    for (const [unit, sale] of [["kg", "kg"], ["pz", "pz"], ["cs", "g"]]) {
      expect(preparationWeightSuffices(unit, sale)).toBe(false);
      expect(validPreparationAmounts(unit, sale, null, 9.15)).toBe(false);
    }
    expect(validPreparationAmounts("kg", "kg", 3, 3)).toBe(true);
  });
  it("riprendi o sostituisci non vengono completati dal peso", () => {
    for (const outcome of ["resume", "replace"] as const)
      expect(preparationCardTone({ ...line, unit: "cs", priceUnit: "kg", prepared: null, weight: 9.15, state: "confirmed", outcome })).toBe("partial");
  });
});
