/** Pure adapter: result of the DB rule ddt_order_line_matches → what «Registra arrivo merce» shows. No matching rule lives here. */
import { z } from 'zod';
import type { IncassiLineMatch } from './incassi-receive';

const num = z.number().finite().nullable();
const text = z.string().nullable();
const SharedLine = z.object({
  order_item_id: z.string(), status: z.enum(['abbinata', 'differenza', 'eccedenza', 'da_controllare', 'mancante']),
  document_id: text, doc_number: text, quantity: num, unit: text, price: num, reason: text,
  quantity_basis: z.enum(['ordine', 'magazzino']).nullable(),
});
const SharedExtra = z.object({
  document_id: z.string(), doc_number: text, line_position: z.number().int().positive(), code: text, description: text,
  quantity: num, unit: text, price: num, reason: z.string(), loadable: z.boolean(), not_loadable_reason: text, already_loaded: z.boolean(),
});
const SharedMatch = z.object({ document_state: z.string(), lines: z.array(SharedLine), extra_lines: z.array(SharedExtra) });

/** A DDT row left without an order row: never summed to an order row; loaded separately only by an explicit choice. */
export type IncassiExtraLine = {
  position: number; documentId: string; docNumber: string | null; code: string | null; description: string | null;
  qty: number | null; um: string | null; price: number | null; reason: string;
  loadable: boolean; notLoadableReason: string | null; alreadyLoaded: boolean;
};
export type SharedReceiveMatch = { byOrderItem: Record<string, IncassiLineMatch>; extras: IncassiExtraLine[] };

/** «mancante» stays without a proposal (as before); every other row carries the DB outcome unchanged. */
export function receiveFromSharedMatch(raw: unknown): SharedReceiveMatch {
  const result = SharedMatch.parse(raw);
  const byOrderItem: Record<string, IncassiLineMatch> = {};
  for (const l of result.lines) {
    if (l.status === 'mancante') continue;
    byOrderItem[l.order_item_id] = {
      ...(l.document_id ? { documentId: l.document_id } : {}), status: l.status, docNumber: l.doc_number,
      qty: l.quantity, unit: l.unit, price: l.price, reason: l.reason, basis: l.quantity_basis,
    };
  }
  const extras = result.extra_lines.map((x): IncassiExtraLine => ({
    position: x.line_position, documentId: x.document_id, docNumber: x.doc_number, code: x.code, description: x.description,
    qty: x.quantity, um: x.unit, price: x.price, reason: x.reason,
    loadable: x.loadable, notLoadableReason: x.not_loadable_reason, alreadyLoaded: x.already_loaded,
  }));
  return { byOrderItem, extras };
}
