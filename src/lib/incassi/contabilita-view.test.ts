import { test, expect } from "vitest";
import { byDestination, customerTotal, docStatus, inPeriod, type ContabDoc } from "./contabilita-view";

const d = (o: Partial<ContabDoc> = {}): ContabDoc => ({ documento_id: "d1", tipo: "D", sottotipo: "ddt", numero: "1", anno: 2026, data: "2026-11-10",
  totale: 10, pagato: 0, residuo: 10, abbuono: 0, rettifiche: 0, stato_pagamento: "da_pagare", scadenza: null, fattura: null, destinazione: null, ...o });

test("stato: da pagare, pagato col metodo, fatturato", () => {
  expect(docStatus(d(), [])).toBe("Da pagare");
  expect(docStatus(d({ stato_pagamento: "pagato" }), [{ pagamento_id: "p", data: null, importo: 10, metodo: "contanti", documento: { id: "d1", tipo: "D", numero: "1", anno: 2026, data: "2026-11-10" } }])).toBe("Pagato · contanti");
  expect(docStatus(d({ fattura: { id: "f", numero: "1982", anno: 2026, data: "2026-11-28" } }), [])).toBe("→ Fatt. 1982 del 28/11/26");
});
test("saldo non arrivato → null, mai zero", () => {
  expect(customerTotal([])).toBeNull();
  expect(customerTotal([{ saldo_id: "s", luogo_id: null, luogo_nome: null, totale: true, saldo: 0, credito: 0, aggiornato_at: null }])).toBe(0);
});
test("periodi", () => {
  const today = new Date(2026, 10, 29);
  expect(inPeriod("2026-11-02", "mese", today)).toBe(true);
  expect(inPeriod("2026-10-02", "mese_scorso", today)).toBe(true);
  expect(inPeriod("2026-03-02", "anno", today)).toBe(true);
  expect(inPeriod("2025-03-02", "altro", today)).toBe(true);
  expect(inPeriod("2025-12-02", "mese_scorso", new Date(2026, 0, 5))).toBe(true);
});
test("riepilogo per destinazione", () => {
  const r = byDestination([d({ destinazione: { id: "a", nome: "Bar", indirizzo: null }, pagato: 4 }), d({ documento_id: "d2", destinazione: { id: "a", nome: "Bar", indirizzo: null } })], []);
  expect(r).toEqual([{ id: "a", nome: "Bar", documenti: 2, totale: 20, pagato: 4, saldo: null }]);
});
