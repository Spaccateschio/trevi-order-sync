/** Pure rules for «DDT da abbinare»: presentation only, the DB re-checks everything. */
export type PendingDdtLine = { key: string; code: string | null; description: string | null; qty: number | null; um: string | null; price: number | null; matchedProductId: string | null; sellerProductDescription?: string | null; sellerProductCount?: number | null; sellerProductFromDdt?: boolean; autoCreate?: boolean | undefined; customerLinkCount?: number | null };
export type PendingDdt = { id: string; customerName: string | null; customerCode: string | null; docNumber: string | null; docDate: string | null; lines: PendingDdtLine[]; existingOrderNumber: string | null; existingOrderId?: string | null; existingOrderDaneaNumber?: number | null; existingOrderDate?: string | null; existingOrderLinkable?: boolean; ignoredAt?: string | null };
export type PendingDdtCandidate = { linkId: string; code: string | null; description: string | null };

/** Ready = customer article linked, or the DB says it will create it with the order (seller product sellable to this customer, no customer article yet). */
export const lineReady = (l: PendingDdtLine) => (l.matchedProductId != null || l.autoCreate === true) && l.qty != null && l.qty > 0 && Boolean(l.um?.trim());
export const unmatchedCount = (d: PendingDdt) => d.lines.filter(l => !lineReady(l)).length;
/** Enabled only with a recognised customer and every line matched; an existing order is only a warning. */
export const canCreatePhoneOrder = (d: PendingDdt) => d.customerName != null && d.lines.length > 0 && unmatchedCount(d) === 0;
export const ddtAmount = (d: PendingDdt) => d.lines.reduce((s, l) => s + (l.qty ?? 0) * (l.price ?? 0), 0);
const itDate = (d: string | null | undefined) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d ?? ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : null; };
/** Warning only: same active relation, order delivery_date = DDT date, order still open. Never blocks the phone order. */
export const existingOrderWarning = (d: PendingDdt) => {
  if (!d.existingOrderNumber) return null;
  const n = d.existingOrderDaneaNumber != null ? ` (N. ${d.existingOrderDaneaNumber})` : '';
  const day = itDate(d.existingOrderDate ?? d.docDate);
  return `Il cliente ha già l'ordine ${d.existingOrderNumber}${n}${day ? ` del ${day}` : ''}. Se questo DDT ne fa parte non creare un ordine telefonico.`;
};
/** «Collega a ORD-…» only with the warning and when the DB says that order has no DDT yet; the DB re-checks. */
export const canLinkToExistingOrder = (d: PendingDdt) => Boolean(d.existingOrderNumber && d.existingOrderId && d.existingOrderLinkable);
export const isIgnored = (d: PendingDdt) => d.ignoredAt != null;
/** Ignored DDT are hidden unless «Mostra ignorati» is on; nothing is deleted. */
export const visiblePendingDocs = <T extends { doc: PendingDdt }>(rows: T[], showIgnored: boolean) => rows.filter(r => showIgnored || !isIgnored(r.doc));
export const ignoredCount = (rows: { doc: PendingDdt }[]) => rows.filter(r => isIgnored(r.doc)).length;
export type LineMatchState = 'abbinata' | 'creata_con_ordine' | 'articoli_multipli' | 'non_vendibile' | 'in_catalogo' | 'creabile' | 'codice_duplicato' | 'non_creabile' | 'da_controllare';
/** abbinata = customer article linked; in_catalogo = one supplier product has the Danea code but the customer has no linked article;
 *  creabile = code missing from the supplier catalogue, with code, description and unit → «Crea prodotto da DDT»;
 *  codice_duplicato = same code in more products/archives (never created); non_creabile = code, description or unit missing. */
export function lineMatchState(l: PendingDdtLine): LineMatchState {
  if (lineReady(l)) return l.matchedProductId != null ? 'abbinata' : 'creata_con_ordine';
  if (l.matchedProductId != null || l.autoCreate === true) return 'da_controllare';
  if ((l.customerLinkCount ?? 0) > 1) return 'articoli_multipli';
  if ((l.sellerProductCount ?? (l.sellerProductDescription != null ? 1 : 0)) > 1) return 'codice_duplicato';
  if (l.sellerProductDescription != null || (l.sellerProductCount ?? 0) === 1) return l.autoCreate === false ? 'non_vendibile' : 'in_catalogo';
  return l.code?.trim() && l.description?.trim() && l.um?.trim() ? 'creabile' : 'non_creabile';
}
export const canCreateProductFromLine = (l: PendingDdtLine) => lineMatchState(l) === 'creabile';


const num = (v: unknown) => typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null;
const txt = (v: unknown) => typeof v === 'string' && v.trim() ? v : null;
/** Maps the DB payload; a manual choice wins over the automatic code match, and only normalised units count. */
export function mapPendingDocs(raw: unknown, manual: Record<string, Record<string, string>> = {}): { doc: PendingDdt; candidates: PendingDdtCandidate[] }[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((d: Record<string, unknown>) => {
    const id = String(d['id']);
    const lines = (Array.isArray(d['lines']) ? d['lines'] : []) as Record<string, unknown>[];
    return {
      doc: { id, customerName: txt(d['customer_name']), customerCode: txt(d['customer_code']), docNumber: txt(d['doc_number']), docDate: txt(d['doc_date']), existingOrderNumber: txt(d['existing_order_number']), existingOrderId: txt(d['existing_order_id']), existingOrderDaneaNumber: num(d['existing_order_danea_number']), existingOrderDate: txt(d['existing_order_date']), existingOrderLinkable: d['existing_order_linkable'] === true, ignoredAt: txt(d['ignored_at']),
        lines: lines.map(l => { const key = String(l['idx']); return { key, code: txt(l['code']), description: txt(l['description']), qty: num(l['qty']), um: txt(l['um_normalized']), price: num(l['price']), matchedProductId: manual[id]?.[key] ?? txt(l['auto_link_id']), sellerProductDescription: txt(l['seller_product_description']), sellerProductCount: num(l['seller_product_count']), sellerProductFromDdt: l['seller_product_from_ddt'] === true, autoCreate: typeof l['auto_create'] === 'boolean' ? l['auto_create'] : undefined, customerLinkCount: num(l['customer_link_count']) }; }) },
      candidates: ((Array.isArray(d['candidates']) ? d['candidates'] : []) as Record<string, unknown>[]).map(c => ({ linkId: String(c['link_id']), code: txt(c['code']), description: txt(c['description']) })),
    };
  });
}
/** Only manual choices are sent; the server recomputes automatic matches itself. */
export const manualMatchesPayload = (manual: Record<string, string> | undefined) => ({ ...(manual ?? {}) });
