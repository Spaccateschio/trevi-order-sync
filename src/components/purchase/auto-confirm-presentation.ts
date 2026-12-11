/**
 * Regole pure per le righe del carico confermate automaticamente (un'ora dalla consegna) e per «Correggi».
 * Il database resta l'unica autorità: qui si decide solo cosa mostrare e quando abilitare il salvataggio.
 */
import { parseQuantity, qty } from "@/lib/inventory";

export type AutoConfirmCorrection = {
  delta: number;
  previousQuantity: number;
  newQuantity: number;
  reason: string;
  correctedByName: string | null;
  createdAt: string;
  lotRemainingAfter: number | null;
};

export type AutoConfirmedRow = {
  id: string;
  name: string;
  unit: string | null;
  /** Quantità scritta dal carico automatico: non cambia mai. */
  confirmedQuantity: number;
  orderedQuantity?: number | null;
  orderedUnit?: string | null;
  autoConfirmedAt: string;
  /** In ordine di tempo. */
  corrections: AutoConfirmCorrection[];
};

export const CORRECTION_REASON_MAX = 120;

const withUnit = (value: number, unit: string | null) => `${qty(value)}${unit ? ` ${unit}` : ""}`;

/** Quantità valida oggi: carico automatico più tutte le rettifiche. */
export function currentAutoConfirmedQuantity(row: AutoConfirmedRow): number {
  return Math.round((row.confirmedQuantity + row.corrections.reduce((sum, c) => sum + c.delta, 0)) * 1e6) / 1e6;
}

export function lastAutoConfirmCorrection(row: AutoConfirmedRow): AutoConfirmCorrection | null {
  return row.corrections[row.corrections.length - 1] ?? null;
}

/** «+2,5 kg» / «−1,5 kg». */
export function correctionDeltaLabel(delta: number, unit: string | null): string {
  return `${delta > 0 ? "+" : "−"}${withUnit(Math.abs(delta), unit)}`;
}

/** null = si può salvare; altrimenti il motivo per cui il salvataggio resta spento. */
export function correctionDraftError(row: AutoConfirmedRow, rawQuantity: string, reason: string): string | null {
  const value = parseQuantity(rawQuantity);
  if (value === null || value < 0) return "Indica la quantità arrivata davvero";
  if (value === currentAutoConfirmedQuantity(row)) return "La quantità è già quella registrata";
  if (!reason.trim()) return "Il motivo è obbligatorio";
  if (reason.trim().length > CORRECTION_REASON_MAX) return `Motivo troppo lungo (massimo ${CORRECTION_REASON_MAX} caratteri)`;
  return null;
}

/** Avviso, mai blocco: la rettifica può portare il lotto sotto zero. */
export function lotBelowZeroWarning(lotRemaining: number | null, unit: string | null): string | null {
  return lotRemaining !== null && lotRemaining < 0 ? `Il lotto risulta sotto zero (−${withUnit(Math.abs(lotRemaining), unit)}): controlla la giacenza` : null;
}

/** Testo dell'elenco ordini: quante righe e quando. */
export function autoConfirmedOrderLabel(count: number): string | null {
  if (count <= 0) return null;
  return count === 1 ? "1 riga confermata automaticamente" : `${count} righe confermate automaticamente`;
}

export function autoConfirmedQuantityLabel(row: AutoConfirmedRow): string {
  return withUnit(currentAutoConfirmedQuantity(row), row.unit);
}

/** Compare original receipt and order snapshots only when their units match; corrections remain separate. */
export function autoConfirmedDifference(row: AutoConfirmedRow) {
  const normalize = (unit: string | null | undefined) => {
    const value = unit?.trim().toLowerCase();
    return value === 'pezzo' || value === 'pezzi' ? 'pz' : value;
  };
  if (row.orderedQuantity == null || !row.unit || normalize(row.orderedUnit) !== normalize(row.unit)
    || row.orderedQuantity === row.confirmedQuantity) return null;
  return { ordered: row.orderedQuantity, arrived: row.confirmedQuantity, delta: row.confirmedQuantity - row.orderedQuantity, unit: row.unit };
}
