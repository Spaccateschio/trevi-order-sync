import { describe, expect, it } from "vitest";
import { canReportProblem, canSaveProblem, disputeReasonFor, loadedQuantity, singleConfirmOutcome, type ProblemReport } from "./receive-problem-rules";

const p = (kind: ProblemReport["kind"], writtenQty: number | null = null, reportedAfterConfirm = false): ProblemReport => ({ kind, description: "x", writtenQty, reportedAfterConfirm });

describe("Segnala un problema", () => {
  it("Non arrivato: la riga non viene caricata", () => expect(loadedQuantity(5, p("non_arrivato"))).toBe(0));
  it("Quantità diversa: caricata alla quantità scritta", () => expect(loadedQuantity(5, p("quantita_diversa", 3))).toBe(3));
  it("Reso, Merce rovinata e Prodotto diverso restano alla quantità del DDT", () => {
    for (const kind of ["reso", "rovinata", "prodotto_diverso", "altro"] as const) expect(loadedQuantity(5, p(kind))).toBe(5);
  });
  it("una segnalazione dopo la conferma non cambia il carico", () => expect(loadedQuantity(5, p("non_arrivato", null, true))).toBe(5));
  it("un problema o una riga non sicura non bloccano le altre righe", () => {
    const out = singleConfirmOutcome(
      [{ id: "a", ddtQty: 9, safe: true }, { id: "b", ddtQty: 5, safe: true }, { id: "c", ddtQty: 4, safe: true }, { id: "d", ddtQty: 12, safe: false }],
      { b: p("non_arrivato"), c: p("rovinata") },
    );
    expect(out).toEqual({ loaded: { a: 9, c: 4 }, notLoaded: ["b"], waiting: ["d"] });
  });
  it("si segnala sempre prima della conferma e fino a 7 giorni dopo", () => {
    const at = new Date("2026-12-01T10:00:00Z");
    expect(canReportProblem(null, at)).toBe(true);
    expect(canReportProblem(at, new Date("2026-12-08T10:00:00Z"))).toBe(true);
    expect(canReportProblem(at, new Date("2026-12-08T10:00:01Z"))).toBe(false);
  });
  it("descrizione obbligatoria solo per Altro; Quantità diversa chiede una quantità diversa dal DDT", () => {
    expect(canSaveProblem("altro", " ", null, 5)).toBe(false);
    expect(canSaveProblem("reso", "", null, 5)).toBe(true);
    expect(canSaveProblem("quantita_diversa", "", 5, 5)).toBe(false);
    expect(canSaveProblem("quantita_diversa", "", 4, 5)).toBe(true);
    expect(canSaveProblem("quantita_diversa", "", null, null, true)).toBe(true);
  });
  it("si aggancia ai motivi della contestazione esistente", () => {
    expect(disputeReasonFor("rovinata", null, 5)).toBe("qualita");
    expect(disputeReasonFor("non_arrivato", null, 5)).toBe("non_consegnato");
    expect(disputeReasonFor("quantita_diversa", 7, 5)).toBe("quantita_superiore");
    expect(disputeReasonFor("quantita_diversa", 3, 5)).toBe("quantita_inferiore");
  });
});
