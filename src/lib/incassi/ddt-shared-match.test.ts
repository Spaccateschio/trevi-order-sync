import { describe, expect, it } from 'vitest';
import { receiveFromSharedMatch } from './ddt-shared-match';

const line = (over: Record<string, unknown>) => ({ order_item_id: 'a', status: 'abbinata', document_id: 'd1', doc_number: '9002', quantity: 10, unit: 'kg', price: 1.6, reason: null, quantity_basis: 'ordine', ...over });
const extra = (over: Record<string, unknown> = {}) => ({ document_id: 'd1', doc_number: '9002', line_position: 1, code: 'LIM01', description: 'Limoni (richiesta di ieri)', quantity: 4, unit: 'kg', price: 1.6, reason: 'Riga in più nel documento: stesso codice di una riga già abbinata', loadable: true, not_loadable_reason: null, already_loaded: false, ...over });

describe('receiveFromSharedMatch', () => {
  it('codice ripetuto nel documento: 10 kg abbinati, i 4 kg restano riga in più e non vengono mai sommati', () => {
    const r = receiveFromSharedMatch({ document_state: 'un_documento', lines: [line({})], extra_lines: [extra()] });
    expect(r.byOrderItem['a']).toMatchObject({ status: 'abbinata', qty: 10, documentId: 'd1', basis: 'ordine' });
    expect(r.extras).toHaveLength(1);
    expect(r.extras[0]).toMatchObject({ position: 1, qty: 4, loadable: true, alreadyLoaded: false });
  });
  it('riga mancante: nessuna proposta, come prima', () => {
    const r = receiveFromSharedMatch({ document_state: 'un_documento', lines: [line({ status: 'mancante', document_id: null, doc_number: null, quantity: null, unit: null, price: null, reason: 'Articolo non presente nel documento', quantity_basis: null })], extra_lines: [] });
    expect(r.byOrderItem).toEqual({});
  });
  it('pezzi ordinati e kg ricevuti: abbinata con la quantità di magazzino del documento', () => {
    const r = receiveFromSharedMatch({ document_state: 'un_documento', lines: [line({ quantity: 1.8, quantity_basis: 'magazzino' })], extra_lines: [] });
    expect(r.byOrderItem['a']).toMatchObject({ status: 'abbinata', qty: 1.8, basis: 'magazzino' });
  });
  it('più documenti: da controllare senza quantità e senza documento', () => {
    const r = receiveFromSharedMatch({ document_state: 'piu_documenti', lines: [line({ status: 'da_controllare', document_id: null, doc_number: null, quantity: null, unit: null, price: null, reason: 'Più documenti per questo ordine', quantity_basis: null })], extra_lines: [] });
    expect(r.byOrderItem['a']).toEqual({ status: 'da_controllare', docNumber: null, qty: null, unit: null, price: null, reason: 'Più documenti per questo ordine', basis: null });
  });
  it('riga in più non caricabile porta il motivo', () => {
    const r = receiveFromSharedMatch({ document_state: 'un_documento', lines: [], extra_lines: [extra({ loadable: false, not_loadable_reason: 'Articolo non ordinato: non si può caricare da qui' })] });
    expect(r.extras[0]).toMatchObject({ loadable: false, notLoadableReason: 'Articolo non ordinato: non si può caricare da qui' });
  });
  it('risposta non valida: errore, mai proposte inventate', () => expect(() => receiveFromSharedMatch({ lines: 'x' })).toThrow());
});
