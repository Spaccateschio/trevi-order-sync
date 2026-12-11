import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { quantityLook, sentOrderNote, showAssignmentWarning } from "./card-quantity-look";

describe("aspetto della scheda con quantità", () => {
  it("senza quantità, con zero o «Non acquistare» la scheda resta neutra", () => {
    assert.equal(quantityLook({ quantity: null, saved: false }), "vuota");
    assert.equal(quantityLook({ quantity: 0, saved: true }), "vuota");
    assert.equal(quantityLook({ quantity: 5, saved: true, excluded: true }), "vuota");
  });
  it("quantità scritta ma non confermata = bozza, quantità salvata = salvata", () => {
    assert.equal(quantityLook({ quantity: 3, saved: false }), "bozza");
    assert.equal(quantityLook({ quantity: 3, saved: true }), "salvata");
  });
  it("dopo l'invio dell'ordine la scheda torna neutra", () => {
    assert.equal(quantityLook({ quantity: 3, saved: true, sentOrder: true }), "vuota");
  });
});

describe("avviso «Assegnazione da verificare»", () => {
  it("senza quantità indicata non compare", () => {
    assert.equal(showAssignmentWarning({ status: "da_verificare", decidedQuantity: null, inOrder: false }), false);
  });
  it("con quantità e quote non confrontabili compare", () => {
    assert.equal(showAssignmentWarning({ status: "da_verificare", decidedQuantity: 5, inOrder: false }), true);
  });
  it("non compare su righe già in ordine o in altri stati", () => {
    assert.equal(showAssignmentWarning({ status: "da_verificare", decidedQuantity: 5, inOrder: true }), false);
    assert.equal(showAssignmentWarning({ status: "assegnata", decidedQuantity: 5, inOrder: false }), false);
  });
});

describe("nota «Già ordinato»", () => {
  const format = (n: number) => String(n).replace(".", ",");
  it("riporta quantità, unità e numero d'ordine senza doppioni", () => {
    assert.equal(sentOrderNote({ quantity: 5, unit: "kg", numbers: ["ORD-1", "ORD-1"], format }), "Già ordinato 5 kg · ORD-1");
    assert.equal(sentOrderNote({ quantity: 2.5, unit: "kg", numbers: [], format }), "Già ordinato 2,5 kg");
  });
  it("senza quantità non c'è nota", () => {
    assert.equal(sentOrderNote({ quantity: null, unit: "kg", numbers: [], format }), null);
  });
});
