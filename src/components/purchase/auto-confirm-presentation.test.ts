import { describe, expect, it } from "vitest";

import {
  autoConfirmedDifference,
  autoConfirmedOrderLabel,
  correctionDeltaLabel,
  correctionDraftError,
  currentAutoConfirmedQuantity,
  lastAutoConfirmCorrection,
  lotBelowZeroWarning,
  type AutoConfirmedRow,
} from "./auto-confirm-presentation";

const row = (corrections: AutoConfirmedRow["corrections"] = []): AutoConfirmedRow => ({
  id: "r1", name: "Limoni", unit: "kg", confirmedQuantity: 10, autoConfirmedAt: "2026-12-10T08:00:00Z", corrections,
});
const fix = (previousQuantity: number, newQuantity: number, lotRemainingAfter: number | null = newQuantity) => ({
  delta: newQuantity - previousQuantity, previousQuantity, newQuantity, reason: "Pesata", correctedByName: "Viktor", createdAt: "2026-12-10T09:00:00Z", lotRemainingAfter,
});

describe("righe confermate automaticamente", () => {
  it("pomodori 1 → 1,4 kg confronta l'arrivo originale anche dopo Correggi", () => {
    expect(autoConfirmedDifference({ ...row([fix(1.4, 1.2)]), orderedQuantity: 1, orderedUnit: 'kg', confirmedQuantity: 1.4 })).toMatchObject({ ordered: 1, arrived: 1.4, unit: 'kg' });
  });
  it("zucchine 2 → 2,1 kg conserva le due quantità", () => {
    expect(autoConfirmedDifference({ ...row(), orderedQuantity: 2, orderedUnit: 'kg', confirmedQuantity: 2.1 })).toMatchObject({ ordered: 2, arrived: 2.1 });
  });
  it("non confronta casse e kg né quantità uguali", () => {
    expect(autoConfirmedDifference({ ...row(), orderedQuantity: 2, orderedUnit: 'ct' })).toBeNull();
    expect(autoConfirmedDifference({ ...row(), orderedQuantity: 10, orderedUnit: 'kg' })).toBeNull();
  });
  it("la quantità valida è il carico automatico più le rettifiche, il carico non cambia", () => {
    const r = row([fix(10, 8.5), fix(8.5, 11)]);
    expect(currentAutoConfirmedQuantity(r)).toBe(11);
    expect(r.confirmedQuantity).toBe(10);
    expect(lastAutoConfirmCorrection(r)?.newQuantity).toBe(11);
    expect(lastAutoConfirmCorrection(row())).toBeNull();
  });

  it("Correggi: il motivo è obbligatorio", () => {
    expect(correctionDraftError(row(), "8,5", "")).toBe("Il motivo è obbligatorio");
    expect(correctionDraftError(row(), "8,5", "   ")).toBe("Il motivo è obbligatorio");
    expect(correctionDraftError(row(), "8,5", "Una cassetta in meno")).toBeNull();
  });

  it("Correggi: serve una quantità valida e diversa da quella registrata", () => {
    expect(correctionDraftError(row(), "", "Motivo")).toBe("Indica la quantità arrivata davvero");
    expect(correctionDraftError(row(), "-1", "Motivo")).toBe("Indica la quantità arrivata davvero");
    expect(correctionDraftError(row(), "10", "Motivo")).toBe("La quantità è già quella registrata");
    expect(correctionDraftError(row([fix(10, 8.5)]), "8,5", "Motivo")).toBe("La quantità è già quella registrata");
    expect(correctionDraftError(row([fix(10, 8.5)]), "10", "Motivo")).toBeNull();
    expect(correctionDraftError(row(), "0", "Non arrivato nulla")).toBeNull();
  });

  it("la rettifica si mostra con il segno", () => {
    expect(correctionDeltaLabel(-1.5, "kg")).toBe("−1,5 kg");
    expect(correctionDeltaLabel(2.5, "kg")).toBe("+2,5 kg");
  });

  it("lotto sotto zero: solo un avviso", () => {
    expect(lotBelowZeroWarning(-0.5, "kg")).toBe("Il lotto risulta sotto zero (−0,5 kg): controlla la giacenza");
    expect(lotBelowZeroWarning(0, "kg")).toBeNull();
    expect(lotBelowZeroWarning(null, "kg")).toBeNull();
  });

  it("elenco ordini: conteggio delle righe", () => {
    expect(autoConfirmedOrderLabel(0)).toBeNull();
    expect(autoConfirmedOrderLabel(1)).toBe("1 riga confermata automaticamente");
    expect(autoConfirmedOrderLabel(3)).toBe("3 righe confermate automaticamente");
  });
});
