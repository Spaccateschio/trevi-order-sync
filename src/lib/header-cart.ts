import { parseQuantity } from "@/lib/inventory";

const positive = (raw: unknown) => {
  if (typeof raw !== "string") return false;
  const n = parseQuantity(raw);
  return n !== null && Number.isFinite(n) && n > 0;
};
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

/**
 * Prodotti con una quantità scritta sul dispositivo e non ancora confermata (bozza della Lista).
 * Le righe che hanno già una quantità salvata non si contano due volte.
 */
export function draftProductCount(draft: unknown, savedItemIds: ReadonlySet<string>): number {
  const value = record(draft);
  let n = 0;
  for (const [id, raw] of Object.entries(record(value["edits"]))) if (!savedItemIds.has(id) && positive(raw)) n += 1;
  const notBuying = new Set(Array.isArray(value["catalogNotBuying"]) ? value["catalogNotBuying"].filter((k): k is string => typeof k === "string") : []);
  for (const [key, entry] of Object.entries(record(value["catalogValues"]))) if (!notBuying.has(key) && positive(record(entry)["raw"])) n += 1;
  return n;
}

/** Numero sul carrello in alto: prodotti salvati ancora da ordinare + bozze sul dispositivo. */
export function headerCartCount(toOrder: number | null | undefined, drafts: number): number {
  return Math.max(0, Math.trunc(toOrder ?? 0)) + Math.max(0, drafts);
}

export const ENTRY_CART_EVENT = "efficio-entry-cart-changed";
