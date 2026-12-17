/**
 * Densità delle card di Lista della Spesa e Inventario: sola presentazione.
 * «Compatta» stringe spazi e righe; non nasconde comandi e non cambia dati.
 */
export type DisplayDensity = "normal" | "compact";
export type DensityChoice = { density: unknown; at: number };

export const DENSITY_LABEL: Record<DisplayDensity, string> = { normal: "Normale", compact: "Compatta" };

const isDensity = (value: unknown): value is DisplayDensity => value === "normal" || value === "compact";

/** La scelta dell'utente vince sempre; senza scelta vale il predefinito del posto (pagine vere: Normale). */
export function resolveDensity(saved: unknown, fallback: DisplayDensity = "normal"): DisplayDensity {
  return isDensity(saved) ? saved : fallback;
}

/** Tra dispositivo e account vince la scelta più recente; valori sconosciuti non contano come scelta. */
export function newerDensityChoice(local: DensityChoice, stored: { density?: unknown; at?: unknown } | null | undefined): unknown {
  const storedAt = Number(stored?.at);
  const storedValid = isDensity(stored?.density);
  if (!storedValid) return isDensity(local.density) ? local.density : null;
  if (isDensity(local.density) && local.at >= (Number.isFinite(storedAt) ? storedAt : 0)) return local.density;
  return stored?.density;
}

/** Colonne della griglia compatta: 1 su telefono, 2 su tablet, 3 su schermi larghi (in base allo spazio reale). */
export const COMPACT_GRID_CLASS = "grid grid-cols-1 items-start gap-1.5 @min-[560px]:grid-cols-2 @min-[900px]:grid-cols-3";

/** Collaboratore senza prezzi: la voce del prezzo sparisce anche dal menu «Visualizza dati». */
export function withoutPriceFields<T extends readonly [string, string]>(fields: readonly T[], hidePrices: boolean, priceKeys: readonly string[]): T[] {
  return hidePrices ? fields.filter(([key]) => !priceKeys.includes(key)) : [...fields];
}
