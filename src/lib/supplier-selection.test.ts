import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  autoPickSupplier,
  friendlyAssignError,
  issueReason,
  quickUnitFor,
  quotaFor,
  configuredUnitForManual,
  rebalanceShares,
  rowLabel,
  splitEvenly,
  suppliersForDeliveryDate,
  summarizeRows,
  type PickSupplier,
} from "./supplier-selection";

const kg = { unitId: "u-kg", code: "kg" };
const cs = { unitId: "u-cs", code: "cs" };
const sup = (linkId: string, p: Partial<PickSupplier> = {}): PickSupplier => ({
  linkId, isB2B: false, sourceLinked: false, purchasable: true, allowManual: false, units: [kg], isPreferred: false, ...p,
});

describe("proposta automatica del fornitore", () => {
  it("3 EMME: 1 kg di aglio va al preferito B2B con il suo ID kg, senza conversione", () => {
    const trevi = sup("trevi", { isB2B: true, sourceLinked: true, isPreferred: true, units: [{ unitId: "trevi-kg", code: "kg" }, cs] });
    assert.deepEqual(autoPickSupplier([sup("cartoleria"), trevi], "3-emme-kg", "kg", []), { kind: "pick", linkId: "trevi", reason: "preferito" });
    assert.deepEqual(quotaFor(trevi, "3-emme-kg", "kg", 1, "3-emme-kg", []), { unitId: "trevi-kg", manual: null, quantity: 1 });
  });
  it("ID kg diverso non autorizza casse, codici ambigui o articoli B2B non acquistabili", () => {
    const trevi = sup("trevi", { isB2B: true, sourceLinked: true });
    assert.equal(quickUnitFor(trevi, "3-emme-kg", "cs"), null);
    assert.equal(quickUnitFor({ ...trevi, units: [kg, { unitId: "altro-kg", code: "KG" }] }, "3-emme-kg", "kg"), null);
    assert.equal(quickUnitFor({ ...trevi, purchasable: false }, "3-emme-kg", "kg"), null);
    assert.equal(quickUnitFor(sup("manuale"), "3-emme-kg", "kg"), null);
  });
  it("KG configurato usa l'ID del fornitore, non testo manuale", () => {
    assert.deepEqual(quickUnitFor(sup("cartoleria", { allowManual: true, units: [kg, cs] }), null, "KG"), { unitId: "u-kg", manual: null });
    assert.equal(configuredUnitForManual([kg, cs], " KG "), "u-kg");
  });
  it("con U.M. configurate non propone automaticamente Altra U.M.", () => {
    assert.equal(quickUnitFor(sup("cartoleria", { allowManual: true, units: [cs] }), null, "KG"), null);
  });
  it("testo manuale diverso o ambiguo non viene abbinato né convertito", () => {
    assert.equal(configuredUnitForManual([cs], "KG"), null);
    assert.equal(configuredUnitForManual([kg, { unitId: "altro-kg", code: "KG" }], "kg"), null);
  });
  it("senza U.M. configurate conserva l'acquisto manuale facoltativo", () => {
    assert.deepEqual(quickUnitFor(sup("manuale", { allowManual: true, units: [] }), null, "KG"), { unitId: null, manual: "KG" });
  });
  it("unico fornitore idoneo: scelto (AGLIO SPAGNA 10 kg)", () => {
    assert.deepEqual(autoPickSupplier([sup("a")], null, "kg", []), { kind: "pick", linkId: "a", reason: "unico" });
  });
  it("più fornitori con un solo preferito: scelto il preferito", () => {
    const r = autoPickSupplier([sup("a"), sup("b", { isPreferred: true })], null, "kg", []);
    assert.equal(r.kind === "pick" && r.linkId, "b");
  });
  it("più fornitori senza preferito: nessuna scelta", () => {
    assert.equal(autoPickSupplier([sup("a"), sup("b")], null, "kg", []).kind, "da_scegliere");
  });
  it("preferito in conflitto con la stella dell'Inventario: nessuna scelta", () => {
    assert.equal(autoPickSupplier([sup("a"), sup("b", { isPreferred: true })], null, "kg", ["a"]).kind, "da_scegliere");
  });
  it("preferito uguale alla stella dell'Inventario: scelto", () => {
    assert.equal(autoPickSupplier([sup("a"), sup("b", { isPreferred: true })], null, "kg", ["b"]).kind, "pick");
  });
  it("B2B non in catalogo del fornitore: mai scelto", () => {
    assert.equal(autoPickSupplier([sup("a", { isB2B: true, sourceLinked: true, purchasable: false })], null, "kg", []).kind, "da_scegliere");
  });
  it("U.M. incompatibile (cs contro kg) senza conversione: nessuna scelta", () => {
    assert.equal(autoPickSupplier([sup("a", { units: [kg] })], null, "cs", []).kind, "da_scegliere");
    assert.equal(quickUnitFor(sup("a", { units: [kg] }), null, "cs"), null);
  });
  it("nessun fornitore collegato", () => {
    assert.equal(autoPickSupplier([], null, "kg", []).kind, "senza_fornitore");
  });
  it("un solo fornitore riceve la quantità anche se non consegna in tempo", () => {
    const pool = suppliersForDeliveryDate([sup("trevi")], new Set());
    assert.deepEqual(autoPickSupplier(pool, null, "kg", []), { kind: "pick", linkId: "trevi", reason: "unico" });
  });
  it("nessuno in tempo con più fornitori: nessuna scelta arbitraria o acquisto diretto automatico", () => {
    const pool = suppliersForDeliveryDate([sup("a"), sup("b")], new Set());
    assert.deepEqual(pool.map((s) => s.linkId), ["a", "b"]);
    assert.equal(autoPickSupplier(pool, null, "kg", []).kind, "da_scegliere");
  });
  it("almeno uno in tempo: il filtro esistente continua a preferire chi consegna", () => {
    const pool = suppliersForDeliveryDate([sup("a"), sup("b")], new Set(["b"]));
    assert.deepEqual(pool.map((s) => s.linkId), ["b"]);
  });
  it("senza fornitori il calendario non crea destinazioni", () => {
    assert.deepEqual(suppliersForDeliveryDate([], new Set()), []);
  });
});

describe("ripartizione", () => {
  it("parti uguali con somma esatta", () => {
    assert.deepEqual(splitEvenly(10, 2, true), [5, 5]);
    assert.deepEqual(splitEvenly(10, 3, true), [4, 3, 3]);
    const dec = splitEvenly(10, 3, false);
    assert.equal(Math.round(dec.reduce((a, b) => a + b, 0) * 1000) / 1000, 10);
  });
  it("quota scelta a mano resta, il residuo va agli altri (6 + 4)", () => {
    assert.deepEqual(rebalanceShares(10, [{ id: "a", fixed: 6 }, { id: "b", fixed: null }], true), { a: 6, b: 4 });
  });
  it("mai oltre il totale", () => {
    assert.equal(rebalanceShares(10, [{ id: "a", fixed: 12 }, { id: "b", fixed: null }], true), null);
  });
});

describe("diciture e riepilogo", () => {
  const base = { quantity: 10, locked: true, status: "da_assegnare" as const, linkedSuppliers: 1, quotes: 0 };
  it("quantità digitata ma non confermata non è mai assegnata", () => {
    assert.equal(rowLabel({ ...base, locked: false, status: "assegnata", quotes: 1 }), "Quantità non confermata");
  });
  it("fornitore collegato ma nessuna quota = Fornitore da scegliere", () => {
    assert.equal(rowLabel(base), "Fornitore da scegliere");
    assert.equal(rowLabel({ ...base, linkedSuppliers: 0 }), "Senza fornitore");
  });
  it("cs con quote in kg = Da verificare con motivo conversione", () => {
    const r = { ...base, status: "da_verificare" as const, quotes: 2 };
    assert.equal(rowLabel(r), "Da verificare");
    assert.equal(issueReason(r), "Conversione U.M. da verificare");
  });
  it("ogni prodotto in un solo stato; esclusi a parte", () => {
    const s = summarizeRows([
      { ...base, status: "assegnata", quotes: 1 },
      { ...base, status: "parziale", quotes: 1 },
      base,
      { ...base, locked: false },
      { ...base, excluded: true },
    ]);
    assert.deepEqual(s, { total: 4, assigned: 1, partial: 1, toFix: 2, excluded: 1 });
  });
  it("quota già in un ordine: messaggio chiaro", () => {
    assert.match(friendlyAssignError('violates foreign key constraint "purchase_order_items_source_assignment_id_fkey"'), /Bozze/);
  });
});
