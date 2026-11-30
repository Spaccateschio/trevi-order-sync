import { test, expect } from "vitest";
import { isContabilitaEvent, parseContabilita } from "./contabilita-schema";

const doc = { documento_id: "d1", customer_code: "C01", tipo: "D", sottotipo: "ddt", numero: "16626", anno: 2026, data: "2026-11-25",
  totale: 28.01, importo_incasso: 28.01, pagato: 0, residuo: 28.01, abbuono: 0, rettifiche: 0, stato_pagamento: "da_pagare",
  scadenza: null, scadenza_stato: null, fattura: null, destinazione: null, annullato: false };
const full = { evento: "contabilita_cliente", customer_code: "C01", versione: "abc", sostituzione: true, documenti: [doc], pagamenti: [], saldi: [] };

test("stato completo valido", () => expect(parseContabilita(full).ok).toBe(true));
test("campo mancante in stato completo → rifiutato", () => {
  const { totale: _t, ...d } = doc;
  expect(parseContabilita({ ...full, documenti: [d] }).ok).toBe(false);
});
test("campo non previsto → rifiutato", () => expect(parseContabilita({ ...full, documenti: [{ ...doc, trasportatore: "x" }] }).ok).toBe(false));
test("campo non previsto in testata → rifiutato", () => expect(parseContabilita({ ...full, extra: 1 }).ok).toBe(false));
test("differenze: solo chiave e campi cambiati", () => {
  expect(parseContabilita({ ...full, sostituzione: false, documenti: [{ documento_id: "d1", pagato: 28.01 }] }).ok).toBe(true);
});
test("differenze senza chiave → rifiutato", () => expect(parseContabilita({ ...full, sostituzione: false, documenti: [{ pagato: 1 }] }).ok).toBe(false));
test("codice cliente di riga diverso → rifiutato", () => expect(parseContabilita({ ...full, documenti: [{ ...doc, customer_code: "ALTRO" }] }).ok).toBe(false));
test("chiave ripetuta → rifiutato", () => expect(parseContabilita({ ...full, documenti: [doc, doc] }).ok).toBe(false));
test("riconosce l'evento senza toccare i DDT", () => {
  expect(isContabilitaEvent(full)).toBe(true);
  expect(isContabilitaEvent({ external_id: "x", doc_type: "ddt" })).toBe(false);
});
test("ha_pdf assente accettato", () => expect(parseContabilita(full).ok).toBe(true));
test("ha_pdf booleano accettato", () => expect(parseContabilita({ ...full, documenti: [{ ...doc, ha_pdf: true }] }).ok).toBe(true));
test("ha_pdf non booleano rifiutato", () => {
  expect(parseContabilita({ ...full, documenti: [{ ...doc, ha_pdf: "si" }] }).ok).toBe(false);
  expect(parseContabilita({ ...full, sostituzione: false, documenti: [{ documento_id: "d1", ha_pdf: 1 }] }).ok).toBe(false);
});
