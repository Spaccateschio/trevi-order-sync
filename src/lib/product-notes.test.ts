import { describe, expect, it } from "vitest";

import {
  cleanNote,
  daneaCustomerNote,
  groupSupplierNotes,
  noteModifiedText,
  noteTooLong,
  PRODUCT_NOTE_MAX,
} from "./product-notes";

describe("limite 120 caratteri della nota", () => {
  it("accetta 120 caratteri e rifiuta 121 su una nota nuova", () => {
    expect(PRODUCT_NOTE_MAX).toBe(120);
    expect(noteTooLong("a".repeat(120), null)).toBe(false);
    expect(noteTooLong("a".repeat(121), null)).toBe(true);
  });

  it("gli spazi esterni non contano e il vuoto è nessuna nota", () => {
    expect(noteTooLong(`  ${"a".repeat(120)}  `, null)).toBe(false);
    expect(cleanNote("   ")).toBeNull();
    expect(cleanNote(" maturo ")).toBe("maturo");
  });

  it("una nota storica più lunga resta valida finché non viene cambiata", () => {
    const old = "c".repeat(200);
    expect(noteTooLong(old, old)).toBe(false);
    expect(noteTooLong(`${old}x`, old)).toBe(true);
  });
});

describe("nota del cliente nello scarico Danea", () => {
  it("lascia intera una nota entro il limite", () => {
    expect(daneaCustomerNote("maturo, calibro grande")).toEqual({ text: "maturo, calibro grande", truncated: false });
    expect(daneaCustomerNote("a".repeat(120))).toEqual({ text: "a".repeat(120), truncated: false });
  });

  it("accorcia a 120 caratteri con … finale e lo segnala", () => {
    const r = daneaCustomerNote("a".repeat(150));
    expect(r.truncated).toBe(true);
    expect([...(r.text ?? "")].length).toBe(120);
    expect(r.text?.endsWith("…")).toBe(true);
    expect(r.text?.startsWith("a".repeat(119))).toBe(true);
  });

  it("nessuna nota resta nessuna nota", () => {
    expect(daneaCustomerNote(null)).toEqual({ text: null, truncated: false });
    expect(daneaCustomerNote("  ")).toEqual({ text: null, truncated: false });
  });
});

describe("«modificata da … alle …»", () => {
  it("mostra autore e ora italiana", () => {
    expect(noteModifiedText({ updatedByName: "Mario Rossi", updatedAt: "2027-01-12T08:30:00Z" })).toBe(
      "modificata da Mario Rossi alle 12/01/2027, 09:30",
    );
  });

  it("senza nome mostra solo l'ora; senza dati non mostra nulla", () => {
    expect(noteModifiedText({ updatedByName: null, updatedAt: "2027-01-12T08:30:00Z" })).toBe("modificata alle 12/01/2027, 09:30");
    expect(noteModifiedText({ updatedByName: " ", updatedAt: null })).toBeNull();
    expect(noteModifiedText(null)).toBeNull();
  });
});

describe("note del fornitore per articolo del cliente", () => {
  it("raggruppa per articolo, scarta le vuote e i doppioni", () => {
    const map = groupSupplierNotes([
      { product_id: "p1", supplier_name: "TREVI SRL", note: "solo cassa intera" },
      { product_id: "p1", supplier_name: "TREVI SRL", note: "solo cassa intera" },
      { product_id: "p1", supplier_name: "ALTRO", note: "arrivo il martedì" },
      { product_id: "p2", supplier_name: "TREVI SRL", note: "  " },
      { product_id: "p3", supplier_name: null, note: null },
    ]);
    expect(map.get("p1")).toEqual([
      { supplierName: "TREVI SRL", note: "solo cassa intera" },
      { supplierName: "ALTRO", note: "arrivo il martedì" },
    ]);
    expect(map.has("p2")).toBe(false);
    expect(map.has("p3")).toBe(false);
  });
});
