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

export type HeaderCartLine = { id: string; label: string; quantity: string; unitCode: string | null };
export type HeaderCartProduct = { id: string; code: string; description: string | null; danea_um: string | null };

/** Riepilogo soltanto visivo: la bozza sostituisce il numero salvato, mai una seconda riga. */
export function headerCartLines(saved: readonly HeaderCartLine[], draft: unknown, products: readonly HeaderCartProduct[]): HeaderCartLine[] {
  const value = record(draft);
  const edits = record(value["edits"]);
  const units = record(value["unitEdits"]);
  const result: HeaderCartLine[] = [];
  for (const line of saved) {
    const raw = edits[line.id];
    if (typeof raw === "string" && !positive(raw)) continue;
    const unit = record(units[line.id])["unitCode"];
    result.push({ ...line, quantity: typeof raw === "string" ? raw : line.quantity, unitCode: typeof unit === "string" ? unit : line.unitCode });
  }
  const byId = new Map(products.map((product) => [product.id, product]));
  const append = (key: string, productId: string, raw: unknown, unit: unknown) => {
    if (!positive(raw)) return;
    const product = byId.get(productId);
    if (!product) throw new Error("Articolo non disponibile");
    result.push({ id: key, label: product.description ?? product.code, quantity: raw as string, unitCode: typeof unit === "string" ? unit : product.danea_um });
  };
  for (const [id, raw] of Object.entries(record(value["evalValues"]))) append(`pending:${id}`, id, raw, null);
  const excluded = new Set(Array.isArray(value["catalogNotBuying"]) ? value["catalogNotBuying"] : []);
  for (const [key, entry] of Object.entries(record(value["catalogValues"]))) {
    if (excluded.has(key)) continue;
    const item = record(entry);
    append(`catalog:${key}`, key.slice(key.indexOf(":") + 1), item["raw"], item["unit"]);
  }
  return result;
}

export type HeaderCartAssignment = { id: string; product_supplier_link_id: string | null; supplier_record_id: string | null; deselected_at: string | null };
export type HeaderCartOrderItem = { product_id: string; source_assignment_id: string | null; product_supplier_link_id: string | null; supplier_record_id: string | null; sent: boolean };
/** Stessa copertura del riepilogo corrente: bozze d'ordine e acquisti diretti ancora aperti restano nel carrello. */
export function headerCartDone(item: { product_id: string; manual_purchase_quantity: number | null; manual_purchase_done_at: string | null; shopping_list_item_suppliers: HeaderCartAssignment[] }, orders: readonly HeaderCartOrderItem[]): boolean {
  const assignments = item.shopping_list_item_suppliers.filter((assignment) => !assignment.deselected_at);
  const sent = assignments.length > 0
    ? assignments.every((assignment) => orders.some((order) => order.sent && (order.source_assignment_id === assignment.id || (order.product_id === item.product_id && ((order.product_supplier_link_id !== null && order.product_supplier_link_id === assignment.product_supplier_link_id) || (order.supplier_record_id !== null && order.supplier_record_id === assignment.supplier_record_id))))))
    : item.manual_purchase_quantity !== null || orders.some((order) => order.product_id === item.product_id && order.sent);
  return sent && (item.manual_purchase_quantity === null || item.manual_purchase_done_at !== null);
}
