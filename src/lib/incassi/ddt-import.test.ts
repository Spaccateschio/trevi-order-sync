import { describe, expect, it } from "vitest";
import { ddtImportHttpError, partitionLinkedDdtDocuments, resolveDdtPeriod, validateCustomDdtPeriod } from "./ddt-import";

// Le 00:30 del 30 novembre a Roma: il giorno UTC è ancora 29 novembre.
const now = new Date("2026-11-29T23:30:00.000Z");

describe("periodi prelievo DDT", () => {
  it("Oggi usa il giorno nel fuso Europe/Rome", () => {
    expect(resolveDdtPeriod("oggi", now)).toEqual({ dal: "2026-11-30", al: "2026-11-30" });
  });
  it("Ieri resta nel fuso Europe/Rome", () => {
    expect(resolveDdtPeriod("ieri", now)).toEqual({ dal: "2026-11-29", al: "2026-11-29" });
  });
  it("Settimana corrente parte da lunedì e arriva a oggi", () => {
    expect(resolveDdtPeriod("settimana_corrente", now)).toEqual({ dal: "2026-11-30", al: "2026-11-30" });
    expect(resolveDdtPeriod("settimana_corrente", new Date("2026-12-02T12:00:00.000Z"))).toEqual({ dal: "2026-11-30", al: "2026-12-02" });
  });
  it("Settimana scorsa va da lunedì a domenica", () => {
    expect(resolveDdtPeriod("settimana_scorsa", now)).toEqual({ dal: "2026-11-23", al: "2026-11-29" });
  });
  it("Ultimi 7 giorni comprende oggi e i sei giorni precedenti", () => {
    expect(resolveDdtPeriod("ultimi_7_giorni", now)).toEqual({ dal: "2026-11-24", al: "2026-11-30" });
  });
  it("Personalizzato accetta 31 giorni e rifiuta 32", () => {
    expect(validateCustomDdtPeriod("2026-11-01", "2026-12-01")).toBeNull();
    expect(validateCustomDdtPeriod("2026-11-01", "2026-12-02")).toBe("Il periodo non può superare 31 giorni");
  });
  it("Personalizzato rifiuta date invertite", () => {
    expect(validateCustomDdtPeriod("2026-12-01", "2026-11-30")).toBe("La data iniziale deve precedere quella finale");
  });
});

describe("errori del prelievo", () => {
  it("distingue chiave, periodo e servizio non disponibile", () => {
    expect(ddtImportHttpError(401)).toBe("Autorizzazione a Trevi Incassi non valida");
    expect(ddtImportHttpError(400)).toBe("Periodo non valido: massimo 31 giorni");
    expect(ddtImportHttpError(503)).toBe("Trevi Incassi non è disponibile: riprova tra poco");
  });
});

describe("filtro clienti collegati", () => {
  it("importa solo codici con relazione attiva, ignorando spazi e maiuscole", () => {
    const documents = [
      { external_id: "a", customer_code: " EX001 " },
      { external_id: "b", customer_code: "9999" },
      { external_id: "c", customer_code: "AB12" },
    ];
    const result = partitionLinkedDdtDocuments(documents, new Set(["EX001", "ab12"]));
    expect(result.linked.map((d) => d.external_id)).toEqual(["a", "c"]);
    expect(result.unlinked).toBe(1);
  });
});
