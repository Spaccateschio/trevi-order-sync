import { describe, expect, it } from 'vitest';
import { canCreatePhoneOrder, ddtAmount, existingOrderWarning, unmatchedCount, type PendingDdt } from './phone-order-ddt-logic';

const base: PendingDdt = { id: 'd', customerName: 'ALDER', customerCode: 'EX001', docNumber: '12', docDate: '2026-11-28', existingOrderNumber: null,
  lines: [{ key: '1', code: 'A', description: 'Mele', qty: 2, um: 'kg', price: 1.5, matchedProductId: 'p1' }, { key: '2', code: 'B', description: 'Pere', qty: 3, um: 'pz', price: 1, matchedProductId: 'p2' }] };

describe('ordine telefonico da DDT', () => {
  it('tutte le righe abbinate: creazione consentita', () => expect(canCreatePhoneOrder(base)).toBe(true));
  it('una riga non abbinata blocca la creazione', () => { const d = { ...base, lines: [base.lines[0]!, { ...base.lines[1]!, matchedProductId: null }] }; expect(unmatchedCount(d)).toBe(1); expect(canCreatePhoneOrder(d)).toBe(false); });
  it('riga senza U.M. o quantità blocca', () => expect(canCreatePhoneOrder({ ...base, lines: [{ ...base.lines[0]!, um: '' }] })).toBe(false));
  it('cliente non riconosciuto blocca', () => expect(canCreatePhoneOrder({ ...base, customerName: null })).toBe(false));
  it('ordine esistente per la data: solo avviso, non blocca', () => { const d = { ...base, existingOrderNumber: 'ORD-2026-00012' }; expect(existingOrderWarning(d)).toContain('ORD-2026-00012'); expect(canCreatePhoneOrder(d)).toBe(true); });
  it('importo = somma qty × prezzo DDT', () => expect(ddtAmount(base)).toBe(6));
});

import { mapPendingDocs } from './phone-order-ddt-logic';
describe('mappatura DDT da abbinare', () => {
  const raw = [{ id: 'x', customer_name: 'ALDER', customer_code: 'EX001', doc_number: '9', doc_date: '2026-11-28', existing_order_number: null,
    lines: [{ idx: 0, code: 'A', description: 'Mele', qty: 2, um: 'KG', um_normalized: 'kg', price: 1, auto_link_id: 'l1' }, { idx: 1, code: 'Z', description: 'Boh', qty: 1, um: 'cs?', um_normalized: null, price: 2, auto_link_id: null }],
    candidates: [{ link_id: 'l1', code: 'A', description: 'Mele' }] }];
  it('abbinamento automatico e U.M. sconosciuta da controllare', () => { const [r] = mapPendingDocs(raw); expect(r!.doc.lines[0]!.matchedProductId).toBe('l1'); expect(r!.doc.lines[1]!.um).toBeNull(); expect(canCreatePhoneOrder(r!.doc)).toBe(false); });
  it('la scelta manuale vale sulla riga, ma U.M. sconosciuta blocca ancora', () => { const [r] = mapPendingDocs(raw, { x: { '1': 'l1' } }); expect(r!.doc.lines[1]!.matchedProductId).toBe('l1'); expect(canCreatePhoneOrder(r!.doc)).toBe(false); });
  it('cliente non riconosciuto: nessun nome, creazione bloccata', () => { const [r] = mapPendingDocs([{ ...raw[0], customer_name: null, lines: [raw[0]!.lines[0]] }]); expect(canCreatePhoneOrder(r!.doc)).toBe(false); });
});

import { canCreateProductFromLine, canLinkToExistingOrder, ignoredCount, lineMatchState, visiblePendingDocs } from './phone-order-ddt-logic';
describe('DDT da abbinare: ignora, avviso, collegamento, catalogo', () => {
  const withOrder: PendingDdt = { ...base, existingOrderNumber: 'ORD-2026-00012', existingOrderId: 'o1', existingOrderDaneaNumber: 37, existingOrderDate: '2026-11-28', existingOrderLinkable: true };
  it('avviso con numero Danea e data', () => expect(existingOrderWarning(withOrder)).toBe("Il cliente ha già l'ordine ORD-2026-00012 (N. 37) del 28/11/2026. Se questo DDT ne fa parte non creare un ordine telefonico."));
  it('avviso senza numero Danea: nessun «N.» inventato', () => expect(existingOrderWarning({ ...withOrder, existingOrderDaneaNumber: null })).toBe("Il cliente ha già l'ordine ORD-2026-00012 del 28/11/2026. Se questo DDT ne fa parte non creare un ordine telefonico."));
  it('l\'avviso non blocca «Crea ordine telefonico»', () => expect(canCreatePhoneOrder(withOrder)).toBe(true));
  it('«Collega» solo con avviso e ordine senza DDT', () => { expect(canLinkToExistingOrder(withOrder)).toBe(true); expect(canLinkToExistingOrder({ ...withOrder, existingOrderLinkable: false })).toBe(false); expect(canLinkToExistingOrder(base)).toBe(false); });
  it('ignorati nascosti finché non si chiede di mostrarli, e contati', () => { const rows = [{ doc: base }, { doc: { ...base, id: 'i', ignoredAt: '2026-12-01T10:00:00Z' } }]; expect(visiblePendingDocs(rows, false).map(r => r.doc.id)).toEqual(['d']); expect(visiblePendingDocs(rows, true)).toHaveLength(2); expect(ignoredCount(rows)).toBe(1); });
  it('stato riga: abbinata, in catalogo senza articolo del cliente, non trovata', () => { const l = base.lines[0]!; expect(lineMatchState(l)).toBe('abbinata'); expect(lineMatchState({ ...l, matchedProductId: null, sellerProductDescription: 'CICORIA IT PAD.' })).toBe('in_catalogo'); expect(lineMatchState({ ...l, matchedProductId: null, sellerProductDescription: null })).toBe('creabile'); });
  it('codice in catalogo ma cliente senza articolo: la creazione resta bloccata', () => expect(canCreatePhoneOrder({ ...base, lines: [{ ...base.lines[0]!, matchedProductId: null, sellerProductDescription: 'CICORIA IT PAD.' }] })).toBe(false));
  it('mappatura dei nuovi campi dal DB', () => { const [r] = mapPendingDocs([{ id: 'x', customer_name: 'A', customer_code: '1', doc_number: '9', doc_date: '2026-12-01', existing_order_number: 'ORD-2026-00001', existing_order_id: 'o', existing_order_danea_number: 5, existing_order_date: '2026-12-01', existing_order_linkable: true, ignored_at: '2026-12-01T09:00:00Z', lines: [{ idx: 0, code: '0263', qty: 1, um_normalized: 'cassa', auto_link_id: null, seller_product_description: 'CICORIA IT PAD.' }], candidates: [] }]); expect(r!.doc.ignoredAt).not.toBeNull(); expect(canLinkToExistingOrder(r!.doc)).toBe(true); expect(lineMatchState(r!.doc.lines[0]!)).toBe('in_catalogo'); });
});

describe('Crea prodotto da DDT: quando è proposto', () => {
  const l = { ...base.lines[0]!, matchedProductId: null, sellerProductDescription: null, sellerProductCount: 0 };
  it('codice assente dal catalogo, con descrizione e U.M.: creabile', () => expect(canCreateProductFromLine(l)).toBe(true));
  it('codice vuoto: riga da controllare, nessuna creazione', () => { expect(lineMatchState({ ...l, code: ' ' })).toBe('non_creabile'); expect(canCreateProductFromLine({ ...l, code: null })).toBe(false); });
  it('senza U.M. riconosciuta o descrizione: nessuna creazione', () => { expect(canCreateProductFromLine({ ...l, um: null })).toBe(false); expect(canCreateProductFromLine({ ...l, description: null })).toBe(false); });
  it('codice già presente (un prodotto): non si crea un doppione', () => expect(canCreateProductFromLine({ ...l, sellerProductCount: 1, sellerProductDescription: 'X' })).toBe(false));
  it('codice in più archivi: da controllare, mai creato', () => { expect(lineMatchState({ ...l, sellerProductCount: 2 })).toBe('codice_duplicato'); expect(canCreateProductFromLine({ ...l, sellerProductCount: 2 })).toBe(false); });
  it('dopo la creazione la riga resta da abbinare finché il cliente non ha l\'articolo', () => expect(canCreatePhoneOrder({ ...base, lines: [{ ...l, sellerProductCount: 1, sellerProductDescription: 'X', sellerProductFromDdt: true }] })).toBe(false));
});

describe('articolo del cliente creato con l\'ordine telefonico', () => {
  const l = { ...base.lines[0]!, matchedProductId: null, sellerProductDescription: 'CICORIA IT PAD.', sellerProductCount: 1, customerLinkCount: 0 };
  it('codice vendibile senza articolo del cliente: riga pronta e ordine creabile senza scelta manuale', () => { const line = { ...l, autoCreate: true }; expect(lineMatchState(line)).toBe('creata_con_ordine'); expect(canCreatePhoneOrder({ ...base, lines: [line] })).toBe(true); });
  it('prodotto nascosto o non vendibile: riga da controllare, ordine bloccato', () => { const line = { ...l, autoCreate: false }; expect(lineMatchState(line)).toBe('non_vendibile'); expect(canCreatePhoneOrder({ ...base, lines: [line] })).toBe(false); });
  it('più articoli del cliente con lo stesso codice: da controllare', () => expect(lineMatchState({ ...l, autoCreate: false, customerLinkCount: 2 })).toBe('articoli_multipli'));
  it('creazione automatica ma senza U.M.: ancora bloccata', () => expect(canCreatePhoneOrder({ ...base, lines: [{ ...l, autoCreate: true, um: null }] })).toBe(false));
  it('codice assente dal catalogo: resta «Crea prodotto da DDT»', () => expect(lineMatchState({ ...l, sellerProductDescription: null, sellerProductCount: 0, autoCreate: false })).toBe('creabile'));
  it('mappatura di auto_create dal DB', () => { const [r] = mapPendingDocs([{ id: 'x', customer_name: 'A', customer_code: '1', doc_number: '9', doc_date: '2026-12-01', lines: [{ idx: 0, code: '0263', qty: 1, um_normalized: 'cassa', auto_link_id: null, seller_product_description: 'CICORIA', seller_product_count: 1, customer_link_count: 0, auto_create: true }], candidates: [] }]); expect(canCreatePhoneOrder(r!.doc)).toBe(true); });
});
