import { describe, expect, it } from "vitest";
import { NOTE_REASONS, canAddNote, canSendNote, confirmOutcome, disputeReasonFor, loadedQuantity, rowDifference } from "./receive-problem-rules";

describe("Arrivo merce semplificato", () => {
  it("le differenze sono solo etichette informative", () => {
    expect(rowDifference({ id: "a", ordered: 9, ddt: 9 })).toBe("nessuna");
    expect(rowDifference({ id: "b", ordered: 6, ddt: 5 })).toBe("quantita_diversa");
    expect(rowDifference({ id: "c", ordered: 3, ddt: null })).toBe("non_nel_documento");
    expect(rowDifference({ id: "d", ordered: null, ddt: 6 })).toBe("in_piu");
  });
  it("vale la quantità del documento anche se diversa dall'ordine", () => expect(loadedQuantity({ id: "b", ordered: 6, ddt: 5 })).toBe(5));
  it("l'articolo non presente nel documento risulta non arrivato", () => expect(loadedQuantity({ id: "c", ordered: 3, ddt: null })).toBe(0));
  it("la riga in più nel documento non viene caricata da sola", () => expect(loadedQuantity({ id: "d", ordered: null, ddt: 6 })).toBe(0));
  it("nessuna riga blocca le altre: ognuna ha il suo esito", () => {
    const out = confirmOutcome([
      { id: "a", ordered: 9, ddt: 9 }, { id: "b", ordered: 6, ddt: 5 }, { id: "c", ordered: 3, ddt: null }, { id: "d", ordered: null, ddt: 6 },
    ]);
    expect(out).toEqual({ loaded: { a: 9, b: 5 }, notArrived: ["c"], extra: ["d"] });
  });
  it("i motivi della nota sono quattro", () => {
    expect(NOTE_REASONS.map((r) => r.label)).toEqual(["Prodotto errato / sostituito", "Qualità non conforme", "Quantità o peso errato", "Problema di consegna"]);
  });
  it("descrizione obbligatoria solo per Problema di consegna", () => {
    expect(canSendNote("ordine", null, "consegna", " ")).toBe(false);
    expect(canSendNote("ordine", null, "consegna", "Arrivato alle 13")).toBe(true);
    expect(canSendNote("ordine", null, "qualita", "")).toBe(true);
    expect(canSendNote("ordine", null, null, "x")).toBe(false);
  });
  it("su un singolo articolo serve l'articolo scelto", () => {
    expect(canSendNote("articolo", null, "qualita", "")).toBe(false);
    expect(canSendNote("articolo", "b", "qualita", "")).toBe(true);
  });
  it("la nota si invia sempre prima della conferma e fino a 7 giorni dopo", () => {
    const at = new Date("2026-12-01T10:00:00Z");
    expect(canAddNote(null, at)).toBe(true);
    expect(canAddNote(at, new Date("2026-12-08T10:00:00Z"))).toBe(true);
    expect(canAddNote(at, new Date("2026-12-08T10:00:01Z"))).toBe(false);
  });
  it("si aggancia ai motivi della contestazione", () => {
    expect(disputeReasonFor("qualita")).toBe("qualita");
    expect(disputeReasonFor("prodotto_errato")).toBe("prodotto_diverso");
  });
});
