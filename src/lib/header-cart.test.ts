import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { draftProductCount, headerCartCount, headerCartLines, headerCartDone } from "./header-cart";

describe("carrello in alto", () => {
  it("conta le bozze con quantità maggiore di zero, senza contare due volte le righe già salvate", () => {
    const draft = { edits: { a: "3", b: "", c: "0", d: "2,5" }, catalogValues: { "own:1": { raw: "4" }, "own:2": { raw: "" }, "own:3": { raw: "1" } }, catalogNotBuying: ["own:3"] };
    assert.equal(draftProductCount(draft, new Set(["d"])), 2);
  });
  it("una bozza illeggibile vale zero", () => {
    assert.equal(draftProductCount(null, new Set()), 0);
    assert.equal(draftProductCount("x", new Set()), 0);
  });
  it("somma i prodotti salvati da ordinare e le bozze", () => {
    assert.equal(headerCartCount(3, 2), 5);
    assert.equal(headerCartCount(null, 0), 0);
  });
});

describe("riepilogo carrello", () => {
  it("mostra articolo e quantità aggiornata senza duplicare la riga salvata", () => {
    assert.deepEqual(headerCartLines([{ id: "r1", label: "Mele", quantity: "2", unitCode: "kg" }], { edits: { r1: "3,5" }, unitEdits: { r1: { unitCode: "cassa" } } }, []), [{ id: "r1", label: "Mele", quantity: "3,5", unitCode: "cassa" }]);
  });
  it("mostra le bozze del catalogo ed esclude quelle senza quantità o non acquistate", () => {
    assert.deepEqual(headerCartLines([], { catalogValues: { "own:p1": { raw: "4", unit: "pz" }, "own:p2": { raw: "2" }, "own:p3": { raw: "0" } }, catalogNotBuying: ["own:p2"] }, [{ id: "p1", code: "001", description: "Pere", danea_um: "kg" }]), [{ id: "catalog:own:p1", label: "Pere", quantity: "4", unitCode: "pz" }]);
  });
  it("una quantità svuotata nella bozza non mostra il vecchio numero", () => {
    assert.deepEqual(headerCartLines([{ id: "r1", label: "Mele", quantity: "2", unitCode: "kg" }], { edits: { r1: "" } }, []), []);
  });
  it("un articolo non leggibile non diventa un elenco falsamente vuoto", () => {
    assert.throws(() => headerCartLines([], { catalogValues: { "cat:p1": { raw: "2" } } }, []), /Articolo non disponibile/);
  });
  it("gli ordini in bozza restano nel carrello, quelli inviati no", () => {
    const item = { product_id: "p1", manual_purchase_quantity: null, manual_purchase_done_at: null, shopping_list_item_suppliers: [{ id: "a1", product_supplier_link_id: "l1", supplier_record_id: "s1", deselected_at: null }] };
    const order = { product_id: "p1", source_assignment_id: "a1", product_supplier_link_id: "l1", supplier_record_id: "s1", sent: false };
    assert.equal(headerCartDone(item, [order]), false);
    assert.equal(headerCartDone(item, [{ ...order, sent: true }]), true);
  });
  it("un acquisto diretto ancora da eseguire resta nel carrello", () => {
    const item = { product_id: "p1", manual_purchase_quantity: 3, manual_purchase_done_at: null, shopping_list_item_suppliers: [] };
    assert.equal(headerCartDone(item, []), false);
    assert.equal(headerCartDone({ ...item, manual_purchase_done_at: "2026-12-31" }, []), true);
  });
});
