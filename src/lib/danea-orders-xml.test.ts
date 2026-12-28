import { test } from "node:test";
import assert from "node:assert/strict";
import { XMLParser } from "fast-xml-parser";
import {
  buildDaneaOrdersXml,
  daneaDeliveryFields,
  daneaDeliverySnapshot,
  daneaDeliveryWarnings,
  daneaLinePrice,
  daneaOrderNumber,
  daneaTruncatedNoteWarnings,
  matchesDaneaFilter,
  parseDaneaRequestFilter,
  type DaneaOrderCandidate,
} from "./danea-orders-xml";

const customer = {
  code: "0072", name: "CLIENTE PROVA SRL", address: "VIA PROVA 1", postcode: "00100", city: "ROMA",
  province: "RM", country: null, fiscal_code: "00000000000", vat_code: "00000000000", email: null,
  phone: null, sdi_code: null, pec: null, archive_ok: true,
};
const line = (o: Partial<DaneaOrderCandidate["lines"][number]> = {}) => ({
  item_id: "i1", seller_code: "0446", description: "ANANAS", quantity: 3, unit: "kg",
  price: 2.2, price_unit: "kg", vat_code: "4", vat_perc: 4, notes: null, ...o,
});
const order = (o: Partial<DaneaOrderCandidate> = {}): DaneaOrderCandidate => ({
  order_id: "o1", number: "ORD-2026-99999", sent_at: "2026-10-15T06:35:00Z", order_date: "2026-10-15",
  delivery_date: "2026-10-16", delivery_time_from: "06:00:00", delivery_time_to: "08:00:00",
  delivery_address_text: null, notes: null, buyer_name: "CLIENTE PROVA SRL", customer, lines: [line()], ...o,
});
const parse = (xml: string) =>
  new XMLParser({ isArray: (n) => n === "Document" || n === "Row" }).parse(xml).EasyfattDocuments;

test("ordine valido: XML EasyfattDocuments con ordine cliente C", () => {
  const r = buildDaneaOrdersXml("TREVI SRL", [order()]);
  const doc = parse(r.xml).Documents.Document[0];
  assert.equal(doc.DocumentType, "C");
  assert.equal(String(doc.CustomerCode).padStart(4, "0"), "0072");
  assert.equal(doc.Date, "2026-10-16");
  assert.equal(String(doc.Rows.Row[0].Code).padStart(4, "0"), "0446");
  assert.equal(doc.Rows.Row[0].Price, 2.2);
  assert.deepEqual(r.exportedIds, ["o1"]);
});

test("ogni riga al primo scarico inizia con quantità e U.M. ordinate dal cliente", () => {
  const r = buildDaneaOrdersXml(null, [order({ lines: [
    line(),
    line({ item_id: "i2", seller_code: "0013", description: "AGLIO", quantity: 1, unit: "cassa", price: 3, price_unit: "cassa" }),
  ] })]);
  const rows = parse(r.xml).Documents.Document[0].Rows.Row;
  assert.equal(rows[0].Notes, "1 cassa");
  assert.equal(rows[1].Notes, "3 kg");
});

test("righe in ordine alfabetico di descrizione, a parità per codice", () => {
  const r = buildDaneaOrdersXml(null, [order({ lines: [
    line({ item_id: "i1", seller_code: "0050", description: "ZENZERO" }),
    line({ item_id: "i2", seller_code: "0020", description: "aglio" }),
    line({ item_id: "i3", seller_code: "0030", description: "ANGURIA" }),
    line({ item_id: "i4", seller_code: "0010", description: "AGLIO" }),
  ] })]);
  const rows = parse(r.xml).Documents.Document[0].Rows.Row;
  assert.deepEqual(
    rows.map((x: { Code: string }) => String(x.Code).padStart(4, "0")),
    ["0010", "0020", "0030", "0050"],
  );
});

test("riscarico: le righe restano nell'ordine in cui erano state inviate", () => {
  const r = buildDaneaOrdersXml(null, [order({ already_exported: true, lines: [
    line({ item_id: "i1", seller_code: "0050", description: "ZENZERO" }),
    line({ item_id: "i2", seller_code: "0010", description: "AGLIO" }),
  ] })]);
  const rows = parse(r.xml).Documents.Document[0].Rows.Row;
  assert.deepEqual(
    rows.map((x: { Code: string }) => String(x.Code).padStart(4, "0")),
    ["0050", "0010"],
  );
});

test("riscarico: nessuna nota aggiunta, resta solo quella del cliente", () => {
  const r = buildDaneaOrdersXml(null, [order({ already_exported: true, lines: [line({ notes: "Nota riga" })] })]);
  assert.equal(parse(r.xml).Documents.Document[0].Rows.Row[0].Notes, "Nota riga");
});

test("U.M. ordinata diversa da U.M. prezzo: niente Price, nota indicativa", () => {
  const d = daneaLinePrice({ price: 2.7, price_unit: "kg", unit: "cs" });
  assert.equal(d.price, null);
  assert.equal(d.note, "Prezzo indicativo 2,70 €/kg – da pesare");
  const r = buildDaneaOrdersXml(null, [order({ lines: [line({ unit: "cs", price: 2.7 })] })]);
  const row = parse(r.xml).Documents.Document[0].Rows.Row[0];
  assert.equal(row.Price, undefined);
  assert.equal(row.Qty, 3);
  assert.equal(row.Um, "cs");
});

test("prezzo mancante: mai zero, campo omesso", () => {
  assert.deepEqual(daneaLinePrice({ price: null, price_unit: "kg", unit: "kg" }), { price: null, note: "Prezzo su richiesta" });
  assert.equal(daneaLinePrice({ price: 0, price_unit: "kg", unit: "kg" }).price, null);
  const r = buildDaneaOrdersXml(null, [order({ lines: [line({ price: null })] })]);
  assert.ok(!r.xml.includes("<Price>"));
});

test("codice cliente mancante: ordine escluso con diagnostica", () => {
  const r = buildDaneaOrdersXml(null, [order({ customer: { ...customer, code: null } })]);
  assert.deepEqual(r.exportedIds, []);
  assert.match(r.excluded[0]!.reasons[0]!, /Codice cliente Danea mancante/);
});

test("cliente non collegato o di altro archivio: escluso", () => {
  assert.equal(buildDaneaOrdersXml(null, [order({ customer: null })]).exportedIds.length, 0);
  assert.equal(buildDaneaOrdersXml(null, [order({ customer: { ...customer, archive_ok: false } })]).exportedIds.length, 0);
});

test("codice articolo mancante: ordine intero escluso", () => {
  const r = buildDaneaOrdersXml(null, [order({ lines: [line(), line({ seller_code: null, description: "BANANE" })] })]);
  assert.deepEqual(r.exportedIds, []);
  assert.match(r.excluded[0]!.reasons.join(), /Codice articolo Danea mancante: BANANE/);
});

test("numerazione: Number = parte numerica, numero Trevi Fruit in InternalComment", () => {
  const doc = parse(buildDaneaOrdersXml(null, [order({ number: "ORD-2026-00004" })]).xml).Documents.Document[0];
  assert.equal(doc.Number, 4);
  assert.equal(doc.InternalComment, "Ordine Trevi Fruit ORD-2026-00004");
});

test("numero ordine non numerico: ordine escluso", () => {
  assert.equal(daneaOrderNumber("ORD-2026-00004"), 4);
  assert.equal(daneaOrderNumber("BOZZA"), null);
  const r = buildDaneaOrdersXml(null, [order({ number: "BOZZA" })]);
  assert.deepEqual(r.exportedIds, []);
  assert.match(r.excluded[0]!.reasons.join(), /Numero ordine non valido/);
});

test("filtri Danea: date e intervallo numeri", () => {
  const f = parseDaneaRequestFilter(
    new URLSearchParams("appver=2&firstdate=2026-01-01&lastdate=2026-12-31&firstnum=4&lastnum=10"),
  );
  assert.deepEqual(f, { firstDate: "2026-01-01", lastDate: "2026-12-31", firstNum: 4, lastNum: 10 });
  assert.equal(matchesDaneaFilter(order({ number: "ORD-2026-00004" }), f), true);
  assert.equal(matchesDaneaFilter(order({ number: "ORD-2026-00003" }), f), false);
  assert.equal(matchesDaneaFilter(order({ number: "ORD-2026-00011" }), f), false);
  assert.equal(matchesDaneaFilter(order({ number: "ORD-2026-00004", order_date: "2025-12-31" }), f), false);
  const none = parseDaneaRequestFilter(new URLSearchParams("firstnum=abc"));
  assert.equal(none.firstNum, null);
  assert.equal(matchesDaneaFilter(order(), none), true);
});

test("numerazione: numero completo in InternalComment", () => {
  const doc = parse(buildDaneaOrdersXml(null, [order()]).xml).Documents.Document[0];
  assert.equal(doc.InternalComment, "Ordine Trevi Fruit ORD-2026-99999");
});

test("nessun ordine: XML valido senza documenti", () => {
  const r = buildDaneaOrdersXml("TREVI SRL", []);
  assert.ok(r.xml.trimEnd().endsWith("</EasyfattDocuments>"));
  assert.equal(parse(r.xml).Documents, "");
});

test("caratteri speciali escapati", () => {
  const r = buildDaneaOrdersXml(null, [order({ customer: { ...customer, name: "A & B <srl>" } })]);
  assert.ok(r.xml.includes("A &amp; B &lt;srl&gt;"));
  assert.equal(parse(r.xml).Documents.Document.length, 1);
});

test("numero Danea per fornitore: due clienti con lo stesso ORD escono con numeri diversi", () => {
  const a = order({ order_id: "a", number: "ORD-2026-00004", danea_number: 6 });
  const b = order({ order_id: "b", number: "ORD-2026-00004", danea_number: 7 });
  const docs = parse(buildDaneaOrdersXml(null, [a, b]).xml).Documents.Document;
  assert.deepEqual(docs.map((d: { Number: number }) => d.Number), [6, 7]);
});

test("firstnum usa il numero Danea: l'ordine di un altro cliente con ORD basso non viene scartato", () => {
  const f = parseDaneaRequestFilter(new URLSearchParams("firstnum=6"));
  assert.equal(matchesDaneaFilter(order({ number: "ORD-2026-00001", danea_number: 6 }), f), true);
  assert.equal(matchesDaneaFilter(order({ number: "ORD-2026-00009", danea_number: 5 }), f), false);
});

test("ordini storici senza numero Danea mantengono il numero dell'ORD (4 e 5)", () => {
  const docs = parse(buildDaneaOrdersXml(null, [
    order({ order_id: "x", number: "ORD-2026-00004", already_exported: true }),
    order({ order_id: "y", number: "ORD-2026-00005", danea_number: 5, already_exported: true }),
  ]).xml).Documents.Document;
  assert.deepEqual(docs.map((d: { Number: number }) => d.Number), [4, 5]);
});

test("nota del cliente sulla riga: intera fino a 120 caratteri, tra quantità e nota prezzo", () => {
  const r = buildDaneaOrdersXml("TREVI SRL", [order({ lines: [line({ notes: "maturo, calibro grande" })] })]);
  const notes = String(parse(r.xml).Documents.Document[0].Rows.Row[0].Notes);
  assert.ok(notes.includes(" – maturo, calibro grande") || notes.startsWith("maturo, calibro grande"), notes);
  assert.deepEqual(daneaTruncatedNoteWarnings([order({ lines: [line({ notes: "maturo" })] })], ["o1"]), []);
});

test("nota del cliente oltre 120 caratteri: accorciata con … nell'XML e segnalata, mai tagliata in silenzio", () => {
  const long = "x".repeat(150);
  const o = order({ lines: [line({ notes: long }), line({ item_id: "i2", seller_code: "0197", notes: "verde" })] });
  const r = buildDaneaOrdersXml("TREVI SRL", [o]);
  const rows = parse(r.xml).Documents.Document[0].Rows.Row as { Notes?: string }[];
  const cut = rows.map((row) => String(row.Notes ?? "")).find((n) => n.includes("xxx"))!;
  assert.ok(cut.includes(`${"x".repeat(119)}…`), cut);
  assert.ok(!cut.includes("x".repeat(120)));
  assert.deepEqual(daneaTruncatedNoteWarnings([o], ["o1"]), [
    "Nota del cliente abbreviata a 120 caratteri nello scarico (intera in Hub): ORD-2026-99999 · 0446",
  ]);
  // Ordini non compresi nello scarico: nessuna segnalazione. La nota in ingresso non viene modificata.
  assert.deepEqual(daneaTruncatedNoteWarnings([o], []), []);
  assert.equal(o.lines[0]!.notes, long);
});

test("riscarico: stessa regola del primo scarico, la nota accorciata resta identica", () => {
  const long = "y".repeat(150);
  const first = buildDaneaOrdersXml("TREVI SRL", [order({ lines: [line({ notes: long })] })]);
  const again = buildDaneaOrdersXml("TREVI SRL", [order({ already_exported: true, lines: [line({ notes: long })] })]);
  const n1 = String(parse(first.xml).Documents.Document[0].Rows.Row[0].Notes);
  const n2 = String(parse(again.xml).Documents.Document[0].Rows.Row[0].Notes);
  assert.ok(n1.includes(`${"y".repeat(119)}…`) && n2.includes(`${"y".repeat(119)}…`));
});

// ---- Destinazione merce: un documento per destinazione, campi Delivery* copiati senza ritocchi ----
const dest = {
  status: "destinazione" as const, destination_id: "d1", name: "Albergo Esempio", address: "Via Prova 29",
  postcode: "00100", city: "Roma", province: "RM",
};

test("destinazione abbinata: Delivery* copiati senza ritocchi dentro il Document, uno per ordine", () => {
  const bar = { ...dest, destination_id: "d2", name: "Bar  Esempio & C.", address: "Via Prova 35/B" };
  const r = buildDaneaOrdersXml("TREVI SRL", [
    order({ order_id: "o1", danea_number: 1, delivery: dest }),
    order({ order_id: "o2", danea_number: 2, delivery: bar }),
  ]);
  const docs = parse(r.xml).Documents.Document;
  assert.equal(docs.length, 2);
  assert.equal(docs[0].DeliveryName, "Albergo Esempio");
  assert.equal(docs[0].DeliveryAddress, "Via Prova 29");
  assert.equal(String(docs[0].DeliveryPostcode).padStart(5, "0"), "00100");
  assert.equal(docs[0].DeliveryCity, "Roma");
  assert.equal(docs[0].DeliveryProvince, "RM");
  // Copia lettera per lettera: doppio spazio e «&» restano (solo codifica XML).
  assert.ok(r.xml.includes("<DeliveryName>Bar  Esempio &amp; C.</DeliveryName>"));
  assert.equal(docs[1].DeliveryAddress, "Via Prova 35/B");
  // Stesso cliente su entrambi i documenti.
  assert.equal(docs[0].CustomerVatCode, docs[1].CustomerVatCode);
});

test("sede: nessun campo Delivery* nel documento", () => {
  const r = buildDaneaOrdersXml("TREVI SRL", [order({ delivery: { status: "sede", destination_id: "d0" } })]);
  assert.ok(!r.xml.includes("<Delivery"));
  assert.deepEqual(r.exportedIds, ["o1"]);
});

test("locale da abbinare: l'ordine esce lo stesso, luogo solo nelle note, con avviso", () => {
  const o = order({ delivery: { status: "da_abbinare", place: "Bar Esempio, Via Prova 35/B, 00100 Roma RM" } });
  const r = buildDaneaOrdersXml("TREVI SRL", [o]);
  assert.deepEqual(r.exportedIds, ["o1"]);
  assert.ok(!r.xml.includes("<Delivery"));
  assert.ok(String(parse(r.xml).Documents.Document[0].FootNotes).includes("Luogo di consegna: Bar Esempio, Via Prova 35/B, 00100 Roma RM"));
  assert.deepEqual(daneaDeliveryWarnings([o], ["o1"]), [
    "Locale da abbinare: ORD-2026-99999 · Bar Esempio, Via Prova 35/B, 00100 Roma RM (uscito con il luogo solo nelle note)",
  ]);
  // Il testo scritto dal cliente sull'ordine ha la precedenza e non viene raddoppiato.
  const withText = buildDaneaOrdersXml("TREVI SRL", [{ ...o, delivery_address_text: "Ingresso retro" }]);
  const notes = String(parse(withText.xml).Documents.Document[0].FootNotes);
  assert.ok(notes.includes("Luogo di consegna: Ingresso retro") && !notes.includes("Via Prova 35/B"));
});

test("senza blocco di consegna (ordini di prima o senza locale): XML identico a oggi", () => {
  const base = buildDaneaOrdersXml("TREVI SRL", [order({ delivery_address_text: "VIA CONSEGNA 2" })]);
  const withNull = buildDaneaOrdersXml("TREVI SRL", [order({ delivery_address_text: "VIA CONSEGNA 2", delivery: null })]);
  assert.equal(withNull.xml, base.xml);
  assert.ok(!base.xml.includes("<Delivery"));
  assert.equal(daneaDeliveryFields(order()), null);
  assert.deepEqual(daneaDeliveryWarnings([order()], ["o1"]), []);
});

test("fotografia allo scarico: solo gli ordini scaricati che hanno un blocco di consegna", () => {
  const snap = daneaDeliverySnapshot(
    [order({ order_id: "o1", delivery: dest }), order({ order_id: "o2" }), order({ order_id: "o3", delivery: { status: "sede" } })],
    ["o1", "o2"],
  );
  assert.deepEqual(snap, { o1: dest });
});

test("Date = giorno di consegna; senza consegna resta la data di invio; note con consegna e ordine ricevuto", () => {
  const withDay = parse(buildDaneaOrdersXml(null, [order({ delivery_date: "2026-10-20" })]).xml).Documents.Document[0];
  assert.equal(withDay.Date, "2026-10-20");
  assert.equal(withDay.FootNotes, "Consegna richiesta: 20/10/2026 06:00–08:00 — Ordine ricevuto il 15/10/2026");
  const noDay = parse(buildDaneaOrdersXml(null, [order({ delivery_date: null, delivery_time_from: null, delivery_time_to: null })]).xml).Documents.Document[0];
  assert.equal(noDay.Date, "2026-10-15");
  assert.equal(noDay.FootNotes, "Ordine ricevuto il 15/10/2026");
});

test("riscarico nel formato storico: Date resta la data di invio e le note non cambiano", () => {
  const doc = parse(buildDaneaOrdersXml(null, [order({ already_exported: true, delivery_date: "2026-10-20" })]).xml).Documents.Document[0];
  assert.equal(doc.Date, "2026-10-15");
  assert.equal(doc.FootNotes, "Consegna richiesta: 20/10/2026 06:00–08:00");
});

test("ordine modificato dopo lo scarico (regola unica): esce con il giorno nuovo e lo stesso numero", () => {
  const doc = parse(buildDaneaOrdersXml(null, [order({ already_exported: true, legacy_format: false, danea_number: 9001, delivery_date: "2026-10-22" })]).xml).Documents.Document[0];
  assert.equal(doc.Date, "2026-10-22");
  assert.equal(doc.Number, 9001);
});

test("il filtro per date di Danea usa la data di invio: una consegna futura non resta fuori", () => {
  const future = order({ delivery_date: "2026-11-30" });
  const f = { firstDate: "2026-10-01", lastDate: "2026-10-31", firstNum: null, lastNum: null };
  assert.equal(matchesDaneaFilter(future, f), true);
  assert.equal(matchesDaneaFilter(order({ order_date: "2026-11-02", delivery_date: "2026-10-20" }), f), false);
});
