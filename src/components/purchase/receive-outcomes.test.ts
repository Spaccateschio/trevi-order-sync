import { describe, expect, it } from 'vitest';
import { confirmUntouched, initialReceiveDraft, receivePayload, receiveSummary, receiveLineColumns, chooseReceiveOutcome, canReceiveExcess, type ReceiveLine } from './receive-outcomes';

const line: ReceiveLine = { key: 'a', orderItemId: 'a', deliveryItemId: null, productId: 'p', code: 'A', name: 'Aglio', version: 'v', ordered: 10, baseline: 10, unitCode: 'kg', stockUnitCode: 'kg', sameUnit: true, declaredStock: null, declaredPurchase: null, lineType: 'ordinata', producer: null, lot: null, expiry: null, unitCost: null, priceUnitCode: null, priceUnitId: null, verifiedStock: null, priceQuantity: null };
describe('ricezione unica', () => {
  it('pezzi in più coperti dal DDT: 1 ordinato, 2 arrivati e prezzo per pz', () => {
    const pieces: ReceiveLine = { ...line, baseline: 1, ordered: 1, unitCode: 'pz', stockUnitCode: 'pz', incassi: { status: 'differenza', documentId: 'd1', docNumber: '17275', qty: 2, unit: 'pz', price: 3, reason: null } };
    const p = receivePayload(pieces, initialReceiveDraft(pieces), false);
    expect([p.quantity, p.verified_quantity, p.price_unit_code, p.price_quantity]).toEqual([2, 2, 'pz', 2]);
    expect(() => receivePayload(pieces, { ...initialReceiveDraft(pieces), quantity: '3' }, false)).toThrow('eccedenza');
  });
  it('kg in meno coperti dal DDT: 2 ordinati, 1,4 arrivati senza riproporre 2', () => {
    const less: ReceiveLine = { ...line, baseline: 2, incassi: { status: 'differenza', documentId: 'd1', docNumber: '17275', qty: 1.4, unit: 'kg', price: 3, reason: null } };
    expect(receivePayload(less, initialReceiveDraft(less), false).verified_quantity).toBe(1.4);
    expect(receivePayload(less, chooseOkDraft(less, initialReceiveDraft(less)), false).quantity).toBe(1.4);
    expect(confirmUntouched([less], {})['a']?.quantity).toBe('1.4');
  });
  it('Conferma tutte tocca solo righe non lavorate', () => {
    const partial = { ...initialReceiveDraft(line), outcome: 'parziale' as const, quantity: '4' };
    const lines = [line, { ...line, key: 'b' }];
    const result = confirmUntouched(lines, { a: partial });
    expect(result['a']).toEqual(partial);
    expect(result['b']?.outcome).toBe('ok');
  });
  it('OK registra 10 kg dichiarati e verificati distinti', () => {
    const payload = receivePayload(line, { ...initialReceiveDraft(line), outcome: 'ok' }, false);
    expect(payload.declared_stock_quantity).toBe(10); expect(payload.verified_quantity).toBe(10);
  });
  it('Parziale registra solo 4 dei 10 kg', () => {
    const payload = receivePayload(line, { ...initialReceiveDraft(line), outcome: 'parziale', quantity: '4' }, false);
    expect(payload.arrived_quantity).toBe(4); expect(payload.verified_quantity).toBe(4);
  });
  it('Mancante è zero con motivo, non un carico', () => {
    const payload = receivePayload(line, { ...initialReceiveDraft(line), outcome: 'mancante', missingReason: 'Arriva domani' }, false);
    expect(payload.verified_quantity).toBe(0); expect(payload.missing_reason).toBe('Arriva domani');
  });
  it('Danneggiato distingue 10 arrivati e 7 buoni con motivo qualità', () => {
    const payload = receivePayload(line, { ...initialReceiveDraft(line), outcome: 'danneggiato', goodQuantity: '7' }, false);
    expect(payload.declared_stock_quantity).toBe(10); expect(payload.verified_quantity).toBe(7); expect(payload.reason).toBe('qualita');
  });
  it('non sovrascrive il dichiarato del fornitore quando arrivano solo 4 kg', () => {
    const payload = receivePayload({ ...line, declaredStock: 10 }, { ...initialReceiveDraft(line), outcome: 'parziale', quantity: '4' }, true);
    expect(payload.declared_stock_quantity).toBe(10); expect(payload.verified_quantity).toBe(4);
  });
  it('senza conversione non scambia due casse per due kg', () => {
    const crates = { ...line, unitCode: 'casse', sameUnit: false, baseline: 2 };
    expect(() => receivePayload(crates, { ...initialReceiveDraft(crates), outcome: 'ok' }, false)).toThrow();
    const payload = receivePayload(crates, { ...initialReceiveDraft(crates), outcome: 'ok', stockQuantity: '13,4' }, false);
    expect(payload.quantity).toBe(2); expect(payload.verified_quantity).toBe(13.4);
  });
  it('impedisce di confermare una riga senza esito', () => expect(() => receivePayload(line, initialReceiveDraft(line), false)).toThrow('esito'));
  it('riepiloga ogni esito senza confondere i mancanti con gli OK', () => {
    const summary = receiveSummary([line, { ...line, key: 'b' }], { a: { ...initialReceiveDraft(line), outcome: 'mancante' } });
    expect(summary).toEqual({ ok: 0, parziale: 0, mancante: 1, danneggiato: 0, eccedenza: 0, untouched: 1 });
  });
  it('non produce un costo se manca la quantità nella U.M. prezzo diversa', () => {
    const payload = receivePayload(line, { ...initialReceiveDraft(line), outcome: 'ok', unitCost: '3', priceUnitCode: 'cassa' }, false);
    expect(payload.price_quantity).toBeNull();
  });
  it('trasmette la versione del carico in bozza per non sovrascriverlo', () => {
    const existing = { ...line, receiptId: 'receipt', receiptItemId: 'item', receiptVersion: '2026-11-26T08:00:00Z', receiptItemVersion: '2026-11-26T08:01:00Z' };
    const payload = receivePayload(existing, { ...initialReceiveDraft(existing), outcome: 'ok' }, true);
    expect(payload.receipt_item_version).toBe('2026-11-26T08:01:00Z');
    expect(payload.receipt_version).toBe('2026-11-26T08:00:00Z');
  });
});
describe('receiveLineColumns', () => {
  it('mostra ordinato e dichiarato con le loro unità', () => {
    const c = receiveLineColumns({ ...line, ordered: 2, orderedUnitCode: 'pz', unitCode: 'kg', stockUnitCode: 'cs', sameUnit: false, declaredPurchase: 0.2, declaredStock: 1 });
    expect(c.ordered).toBe('2 pz');
    expect(c.arrived).toBe('0,2 kg');
    expect(c.arrivedStock).toBe('1 cs');
  });
  it('senza dichiarazione arrivato è assente', () => {
    expect(receiveLineColumns(line).arrived).toBeNull();
  });
  it('senza prezzo non mostra nulla', () => {
    expect(receiveLineColumns(line).price).toBeNull();
  });
  it('prezzo con la sua unità', () => {
    expect(receiveLineColumns({ ...line, unitCost: 3.5, priceUnitCode: 'kg' }).price).toMatch(/3,50.*€ \/ kg/);
  });
});

const excessLine: ReceiveLine = { ...line, ordered: 1, baseline: 1, incassi: { status: 'eccedenza', documentId: 'd1', docNumber: '42', qty: 1.55, unit: 'kg', price: 3.5, reason: null } };
describe('eccedenza DDT kg', () => {
  it('eccedenza esplicita carica 1,55 kg con prezzo DDT e documento', () => {
    const p = receivePayload(excessLine, { ...initialReceiveDraft(excessLine), outcome: 'eccedenza', unitCost: '99' }, false);
    expect(p.quantity).toBe(1.55); expect(p.verified_quantity).toBe(1.55); expect(p.declared_stock_quantity).toBe(1.55);
    expect(p.unit_cost).toBe(3.5); expect(p.price_quantity).toBe(1.55); expect(p.price_unit_code).toBe('kg'); expect(p.excess_confirmed).toBe(true); expect(p.ddt_document_id).toBe('d1');
  });
  it('OK resta 1 kg esatto', () => { const p = receivePayload(excessLine, { ...initialReceiveDraft(excessLine), outcome: 'ok' }, false); expect(p.quantity).toBe(1); expect(p.excess_confirmed).toBe(false); });
  it('bozza iniziale preimpostata come eccedenza con qty e prezzo DDT', () => { const d = initialReceiveDraft(excessLine); expect(d.outcome).toBe('eccedenza'); expect(d.quantity).toBe('1.55'); expect(d.unitCost).toBe('3.5'); expect(d.priceUnitCode).toBe('kg'); expect(d.priceQuantity).toBe('1.55'); });
  it('con consegna dichiarata la bozza non è preimpostata', () => expect(initialReceiveDraft(excessLine, true).outcome).toBeNull());
  it('pz, unità diverse e righe non abbinate restano da verificare', () => { for (const l of [{ ...excessLine, unitCode: 'pz', stockUnitCode: 'pz' }, { ...excessLine, stockUnitCode: 'cs', sameUnit: false }, { ...excessLine, incassi: { ...excessLine.incassi!, status: 'da_controllare' as const } }]) expect(initialReceiveDraft(l).outcome).toBeNull(); });
  it('conferma collettiva conserva l’eccedenza e mette OK alle altre', () => { const other = { ...line, key: 'b' }; const r = confirmUntouched([excessLine, other], {}); expect(r['a']?.outcome).toBe('eccedenza'); expect(r['b']?.outcome).toBe('ok'); const p = receivePayload(excessLine, r['a']!, false); expect(p.quantity).toBe(1.55); });
  it('riepilogo conta l’eccedenza senza click', () => expect(receiveSummary([excessLine], {})).toMatchObject({ eccedenza: 1, untouched: 0 }));
  it('payload senza click include conferma e documento DDT', () => { const p = receivePayload(excessLine, initialReceiveDraft(excessLine), false); expect(p.excess_confirmed).toBe(true); expect(p.ddt_document_id).toBe('d1'); });
  it('pz non possono usare eccedenza', () => { const l = { ...excessLine, unitCode: 'pz', stockUnitCode: 'pz' }; expect(canReceiveExcess(l)).toBe(false); expect(() => receivePayload(l, { ...initialReceiveDraft(l), outcome: 'eccedenza', quantity: '2' }, false)).toThrow('eccedenza'); });
  it('unità diverse non possono usare eccedenza', () => expect(canReceiveExcess({ ...excessLine, stockUnitCode: 'cs', sameUnit: false })).toBe(false));
  it('dichiarazione fornitore resta invariata', () => { expect(canReceiveExcess(excessLine, true)).toBe(false); expect(canReceiveExcess({ ...excessLine, deliveryItemId: 'd' })).toBe(false); expect(() => receivePayload(excessLine, { ...initialReceiveDraft(excessLine), outcome: 'eccedenza' }, true)).toThrow('eccedenza'); });
  it('1,60 kg sopra DDT 1,55 è rifiutato', () => expect(() => receivePayload(excessLine, { ...initialReceiveDraft(excessLine), outcome: 'eccedenza', quantity: '1.60' }, false)).toThrow('eccedenza'));
  it('eccedenza pari all’ordinato è rifiutata', () => expect(() => receivePayload(excessLine, { ...initialReceiveDraft(excessLine), outcome: 'eccedenza', quantity: '1' }, false)).toThrow('eccedenza'));
});

describe('cambio esito dopo eccedenza', () => {
  it('ritorno a OK ripristina 1 kg anche per la quantità prezzo', () => {
    const l = { ...excessLine, priceUnitCode: 'kg' };
    const d = chooseReceiveOutcome(l, { ...initialReceiveDraft(l), outcome: 'eccedenza', priceQuantity: '1.55' }, 'ok');
    const p = receivePayload(l, d, false);
    expect(p.quantity).toBe(1); expect(p.price_quantity).toBe(1); expect(p.unit_cost).toBe(3.5);
  });
  it('1,20 kg confermati entro il DDT usano 1,20 come quantità prezzo', () => {
    const p = receivePayload(excessLine, { ...initialReceiveDraft(excessLine), outcome: 'eccedenza', quantity: '1.20' }, false);
    expect(p.verified_quantity).toBe(1.2); expect(p.price_quantity).toBe(1.2); expect(p.unit_cost).toBe(3.5);
  });
});

import { receiveRowIndicator, requestedPreparedLabel, canConfirmReceipt, receiveCountsLabel, chooseOkDraft } from './receive-outcomes';
describe('ricezione compatta (telefono)', () => {
  const kg = { ...line, ordered: 1, baseline: 1, incassi: { documentId: 'd', status: 'eccedenza' as const, docNumber: '12', qty: 1.55, unit: 'kg', price: 2, reason: null } };
  const dubbio = { ...line, key: 'x', incassi: { status: 'da_controllare' as const, docNumber: '12', qty: null, unit: null, price: null, reason: 'Unità diversa' } };
  it('peso diverso in kg non è mai «!»: la riga preimpostata è a posto', () => {
    expect(receiveRowIndicator(kg, initialReceiveDraft(kg))).toBe('ok');
  });
  it('«!» solo per le righe da controllare, finché non riviste', () => {
    const d = { ...initialReceiveDraft(dubbio), outcome: 'ok' as const };
    expect(receiveRowIndicator(dubbio, d)).toBe('da_controllare');
    expect(receiveRowIndicator(dubbio, d, true)).toBe('ok');
  });
  it('Richiesto e Preparato con l’unità di ciascun lato', () => {
    const pz = { ...line, ordered: 2, orderedUnitCode: 'pz', unitCode: 'pz', incassi: { documentId: 'd', status: 'differenza' as const, docNumber: '1', qty: 1.3, unit: 'kg', price: 3, reason: null } };
    expect(requestedPreparedLabel(pz)).toBe('Richiesto 2 pz · Preparato 1,3 kg');
  });
  it('Segna OK tutte include le preimpostate e abilita Conferma carico senza righe «!»', () => {
    const lines = [kg, { ...line, key: 'b' }];
    const all = confirmUntouched(lines, {});
    expect(all['a']?.outcome).toBe('eccedenza');
    expect(all['b']?.outcome).toBe('ok');
    expect(canConfirmReceipt(lines, all, {})).toBe(true);
  });
  it('Conferma carico resta disattivato con una riga «!» anche dopo Segna OK tutte', () => {
    const lines = [line, dubbio];
    const all = confirmUntouched(lines, {});
    expect(canConfirmReceipt(lines, all, {})).toBe(false);
    expect(canConfirmReceipt(lines, all, { x: true })).toBe(true);
    expect(receiveCountsLabel(lines, all, {})).toBe('1 controllate · 1 da controllare. Tocca una riga per prezzo e dettagli.');
  });
  it('Conferma carico disattivato con righe senza esito o senza righe', () => {
    expect(canConfirmReceipt([line], {}, {})).toBe(false);
    expect(canConfirmReceipt([], {}, {})).toBe(false);
  });
  it('OK sulla riga kg col DDT mantiene la quantità del DDT', () => {
    const back = chooseReceiveOutcome(kg, initialReceiveDraft(kg), 'parziale');
    expect(chooseOkDraft(kg, back).quantity).toBe('1.55');
    expect(chooseOkDraft(line, initialReceiveDraft(line)).outcome).toBe('ok');
  });
});

import { receiveRowHint, receiveSheetMoney, receiveBlockingLabel, ddtFillsStock } from './receive-outcomes';
describe('righe con unità diversa (ordinate a pz, DDT in kg)', () => {
  const mel: ReceiveLine = { ...line, key: 'm', name: 'Melanzane', ordered: 2, baseline: 2, unitCode: 'pz', orderedUnitCode: 'pz', stockUnitCode: 'kg', sameUnit: false, priceUnitCode: 'kg',
    incassi: { documentId: 'd', status: 'da_controllare', docNumber: '16784', qty: 1.3, unit: 'kg', price: 1.35, reason: 'Unità diversa dall\'ordine' } };
  it('DDT nell’unità di magazzino: precompila 1,3 kg e prezzo, nessun «Da confermare»', () => {
    const d = initialReceiveDraft(mel);
    expect(ddtFillsStock(mel)).toBe(true);
    expect([d.stockQuantity, d.unitCost, d.priceUnitCode, d.priceQuantity]).toEqual(['1.3', '1.35', 'kg', '1.3']);
    expect(receiveRowIndicator(mel, d)).toBe('da_fare');
  });
  it('OK registra 2 pz arrivati, 1,3 kg in magazzino, 1,35 €/kg su 1,3', () => {
    const p = receivePayload(mel, chooseOkDraft(mel, initialReceiveDraft(mel)), false);
    expect([p.arrived_quantity, p.verified_quantity, p.unit_cost, p.price_unit_code, p.price_quantity]).toEqual([2, 1.3, 1.35, 'kg', 1.3]);
  });
  it('Segna OK tutte abilita Conferma carico', () => {
    const lines = [line, mel];
    expect(canConfirmReceipt(lines, confirmUntouched(lines, {}), {})).toBe(true);
  });
  it('DDT in un’unità né d’ordine né di magazzino: niente precompilato, resta da confermare', () => {
    const odd = { ...mel, incassi: { ...mel.incassi!, unit: 'cassa', qty: 1 } };
    expect(initialReceiveDraft(odd).stockQuantity).toBe('');
    expect(receiveRowIndicator(odd, confirmUntouched([odd], {})['m']!)).toBe('da_controllare');
    expect(receiveRowHint(odd)).toBe('Ordinato a pezzi, consegnato a casse: tocca per confermare');
    expect(receiveBlockingLabel([odd], {}, {})).toBe('Da confermare prima del carico: Melanzane.');
  });
  it('Prezzo e Importo dal DDT anche con unità diversa; «—» solo senza prezzo', () => {
    const m = receiveSheetMoney(mel, initialReceiveDraft(mel));
    expect([m.price, m.amount].map(v => v?.replace(/\s/g, ' '))).toEqual(['1,35 € / kg', '1,76 €']);
    const noPrice = { ...mel, incassi: { ...mel.incassi!, price: null } };
    expect(receiveSheetMoney(noPrice, initialReceiveDraft(noPrice)).price).toBeNull();
  });
});

import { extraReceivePayload, extraReceivePayloads } from './receive-outcomes';
import type { IncassiExtraLine } from '@/lib/incassi/ddt-shared-match';
describe('abbinamento condiviso riga per riga (passo 3)', () => {
  const extra: IncassiExtraLine = { position: 2, documentId: 'd1', docNumber: '9002', code: 'LIM01', description: 'Limoni (richiesta di ieri)', qty: 4, um: 'kg', price: 1.6, reason: 'Riga in più nel documento: stesso codice di una riga già abbinata', loadable: true, notLoadableReason: null, alreadyLoaded: false };
  it('pezzi ordinati, kg ricevuti: i kg del documento vanno al magazzino, mai nella quantità in pezzi', () => {
    const pz: ReceiveLine = { ...line, ordered: 2, baseline: 2, orderedUnitCode: 'pz', unitCode: 'pz', stockUnitCode: 'kg', sameUnit: false, incassi: { documentId: 'd', status: 'abbinata', docNumber: '1', qty: 1.8, unit: 'kg', price: 2.2, reason: null, basis: 'magazzino' } };
    const d = initialReceiveDraft(pz);
    expect(d.quantity).toBe('2'); expect(d.stockQuantity).toBe('1.8');
    const p = receivePayload(pz, { ...d, outcome: 'ok' }, false);
    expect(p.quantity).toBe(2); expect(p.verified_quantity).toBe(1.8);
    expect(requestedPreparedLabel(pz)).toBe('Richiesto 2 pz · Preparato 1,8 kg');
  });
  it('riga in più mai sommata: la riga abbinata resta 10 kg, i 4 kg sono una riga a parte', () => {
    const matched: ReceiveLine = { ...line, incassi: { documentId: 'd1', status: 'abbinata', docNumber: '9002', qty: 10, unit: 'kg', price: 1.6, reason: null, basis: 'ordine' } };
    expect(receivePayload(matched, { ...initialReceiveDraft(matched), outcome: 'ok' }, false).quantity).toBe(10);
    const p = extraReceivePayload(extra);
    expect(p).toMatchObject({ order_item_id: null, extra_line_position: 2, ddt_document_id: 'd1', quantity: 4, verified_quantity: 4, outcome: 'ok' });
  });
  it('senza scelta o con «Non caricare» la riga in più non viene caricata', () => {
    expect(extraReceivePayloads([extra], {})).toEqual([]);
    expect(extraReceivePayloads([extra], { 2: 'no' })).toEqual([]);
    expect(extraReceivePayloads([extra], { 2: 'carica' })).toHaveLength(1);
  });
  it('riga in più non caricabile: mai caricata, nemmeno se scelta', () => {
    const no = { ...extra, loadable: false, notLoadableReason: 'Articolo non ordinato: non si può caricare da qui' };
    expect(extraReceivePayloads([no], { 2: 'carica' })).toEqual([]);
    expect(() => extraReceivePayload(no)).toThrow();
  });
});
