import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { sortProducts, type ProductRow } from "@/lib/product-grid";

/** Riga minima: interessano solo codice, descrizione e la colonna usata per ordinare. */
const row = (id: string, code: string, description: string | null, extra: Record<string, unknown> = {}) =>
  ({ id, code, description, ...extra }) as unknown as ProductRow;

const order = (products: ProductRow[], columnId: string, desc = false) =>
  sortProducts(products, [{ id: columnId, desc }], new Map()).map((product) => product.description ?? product.code);

const noSort = (products: ProductRow[]) => sortProducts(products, [], new Map()).map((product) => product.description ?? product.code);

describe("ordine della pagina Prodotti", () => {
  const byDescription = [
    row("3", "0003", "Zucchine IT"),
    row("1", "0001", "Aglio SPAGNA"),
    row("2", "0002", "Melanzane IT"),
  ];

  it("colonna Descrizione: elenco A–Z, non per codice", () => {
    assert.deepEqual(order(byDescription, "description"), ["Aglio SPAGNA", "Melanzane IT", "Zucchine IT"]);
  });

  it("colonna Descrizione con freccia inversa: elenco Z–A", () => {
    assert.deepEqual(order(byDescription, "description", true), ["Zucchine IT", "Melanzane IT", "Aglio SPAGNA"]);
  });

  it("stesso valore nella colonna scelta: si legge in ordine A–Z per descrizione", () => {
    const sameUnits = [
      row("c", "0100", "Carote IT", { sale_units: [{ code: "kg", is_default: true, needs_review: false }] }),
      row("a", "0050", "Aglio SPAGNA", { sale_units: [{ code: "kg", is_default: true, needs_review: false }] }),
      row("b", "0090", "Basilico IT", { sale_units: [{ code: "kg", is_default: true, needs_review: false }] }),
    ];
    assert.deepEqual(order(sameUnits, "sale_units"), ["Aglio SPAGNA", "Basilico IT", "Carote IT"]);
  });

  it("stessa categoria: i prodotti restano A–Z dentro la categoria", () => {
    const sameCategory = [
      row("c", "0001", "Zucchine IT", { category: "Ortoggi" }),
      row("a", "0002", "Aglio SPAGNA", { category: "Ortoggi" }),
      row("b", "0003", "Melanzane IT", { category: "Frutta" }),
    ];
    // «Frutta» viene prima di «Ortoggi»; dentro la stessa categoria si legge A–Z.
    assert.deepEqual(order(sameCategory, "category"), ["Melanzane IT", "Aglio SPAGNA", "Zucchine IT"]);
  });

  it("prodotti senza valore nella colonna scelta: ultimi", () => {
    const missing = [
      row("x", "0001", "Prodotto senza categoria", { category: null }),
      row("y", "0002", "Aglio SPAGNA", { category: "Ortoggi" }),
    ];
    assert.deepEqual(order(missing, "category"), ["Aglio SPAGNA", "Prodotto senza categoria"]);
  });

  it("nessuna colonna scelta: resta l'ordine ricevuto (già A–Z per descrizione)", () => {
    assert.deepEqual(noSort(byDescription), ["Zucchine IT", "Aglio SPAGNA", "Melanzane IT"]);
  });
});

import { createdFromDdt as _fromDdt } from "@/lib/product-grid";
describe("prodotti creati da DDT", () => {
  it("etichetta finché Danea non lo ricopre", () => { assert.equal(_fromDdt({ created_from_document_id: "d", last_sync_run_id: null }), true); assert.equal(_fromDdt({ created_from_document_id: "d", last_sync_run_id: "run" }), false); assert.equal(_fromDdt({ created_from_document_id: null }), false); });
});

import { createdBySupplierPhoneOrder as _bySupplier } from "@/lib/product-grid";
describe("articoli creati dal fornitore da ordine telefonico", () => {
  it("etichetta distinta da «Creato da DDT»", () => { const p = { created_from_document_id: "d", created_from_company_id: "s", last_sync_run_id: null }; assert.equal(_bySupplier(p), true); assert.equal(_fromDdt(p), false); assert.equal(_bySupplier({ created_from_document_id: null, created_from_company_id: "s" }), false); });
});
