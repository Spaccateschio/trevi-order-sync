import { describe, expect, it } from "vitest";
import { autoCloseIssueReason, autoCloseIssueTitle } from "./auto-close-issues";

describe("Chiusura automatica: elenco «da controllare» del fornitore", () => {
  it("mostra numero Danea, ORD e cliente", () => {
    expect(autoCloseIssueTitle({ danea_number: 37, order_number: "ORD-2026-00006", customer: "RIPOSATI" })).toBe(
      "N. 37 · ORD-2026-00006 · RIPOSATI",
    );
  });
  it("senza numero Danea non lo inventa", () => {
    expect(autoCloseIssueTitle({ danea_number: null, order_number: "ORD-2026-00005", customer: "ZIA BETTA" })).toBe(
      "ORD-2026-00005 · ZIA BETTA",
    );
  });
  it("il motivo resta quello del database, con iniziale maiuscola", () => {
    expect(autoCloseIssueReason({ reason: "il DDT n. 16891 ha una riga non abbinabile all'ordine (ARANCE)" })).toBe(
      "Il DDT n. 16891 ha una riga non abbinabile all'ordine (ARANCE)",
    );
    expect(autoCloseIssueReason({ reason: "  " })).toBe("Motivo non indicato");
  });
});
