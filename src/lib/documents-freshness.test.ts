import { describe, expect, it } from "vitest";

import { canAskAgain, documentsForCodes, failedLabel, freshnessLabel, refreshMessage, refreshPeriod } from "./documents-freshness";

const now = new Date("2026-12-17T13:00:00Z"); // 14:00 a Roma
const fresh = (lastSyncAt: string | null) => ({ lastSyncAt, lastAttemptAt: null, lastOutcome: null });

describe("aggiornamento documenti", () => {
  it("«Aggiornato alle HH:MM» oggi, con la data negli altri giorni", () => {
    expect(freshnessLabel(fresh("2026-12-17T12:05:00Z"), now)).toBe("Aggiornato alle 13:05");
    expect(freshnessLabel(fresh("2026-12-16T17:40:00Z"), now)).toBe("Aggiornato il 16/12 alle 18:40");
    expect(freshnessLabel(fresh(null), now)).toBe("Nessun documento ricevuto finora");
  });

  it("se l'aggiornamento fallisce restano i dati salvati, con l'avviso", () => {
    expect(failedLabel(fresh("2026-12-17T12:05:00Z"), now)).toBe("Aggiornamento non riuscito, dati delle 13:05");
    expect(failedLabel(fresh("2026-12-16T17:40:00Z"), now)).toBe("Aggiornamento non riuscito, dati del 16/12 alle 18:40");
  });

  it("al massimo una richiesta ogni 5 minuti", () => {
    expect(canAskAgain(null, now)).toBe(true);
    expect(canAskAgain("2026-12-17T12:56:00Z", now)).toBe(false);
    expect(canAskAgain("2026-12-17T12:55:00Z", now)).toBe(true);
  });

  it("senza documenti nuovi scrive «Già aggiornato»", () => {
    const freshness = fresh("2026-12-17T12:05:00Z");
    expect(refreshMessage({ status: "gia_aggiornato", newDocuments: 0, freshness })).toBe("Già aggiornato");
    expect(refreshMessage({ status: "recente", newDocuments: 0, freshness })).toBe("Già aggiornato");
    expect(refreshMessage({ status: "aggiornato", newDocuments: 2, freshness })).toBe("2 nuovi documenti");
  });

  it("tiene solo i documenti dei codici cliente di chi ha chiesto l'aggiornamento", () => {
    const documents = [{ customer_code: " e01 " }, { customer_code: "E02" }, { customer_code: null }];
    expect(documentsForCodes(documents, ["E01"])).toEqual([{ customer_code: " e01 " }]);
    expect(documentsForCodes(documents, [])).toEqual([]);
  });

  it("chiede solo dall'ultimo documento salvato, mai più di 31 giorni", () => {
    expect(refreshPeriod("2026-12-15", "2026-12-17")).toEqual({ dal: "2026-12-15", al: "2026-12-17" });
    expect(refreshPeriod(null, "2026-12-17")).toEqual({ dal: "2026-11-17", al: "2026-12-17" });
    expect(refreshPeriod("2026-01-01", "2026-12-17")).toEqual({ dal: "2026-11-17", al: "2026-12-17" });
  });
});
