import { describe, expect, it } from "vitest";

import { compareUrgency, customerOrderState, hasAttention, lineVariation, matchesPill, pillCounts, type CustomerOrderFacts, type CustomerPrepLine } from "./customer-order-status";

const TODAY = "2026-12-21";
const line = (state: string, requested: number | null, prepared: number | null): CustomerPrepLine => ({ itemId: "i", requested, prepared, unitCode: "kg", state });
const order = (patch: Partial<CustomerOrderFacts> = {}): CustomerOrderFacts => ({ status: "inviato", deliveryDate: TODAY, readyAt: null, preparedAt: null, inCaricoAt: null, consegnaStato: null, consegnaAt: null, lines: [], ...patch });

describe("stato semplice dell'ordine", () => {
  it("è consegnato se la consegna lo dice o se lo stato dell'ordine lo è", () => {
    expect(customerOrderState(order({ consegnaStato: "consegnato" }))).toBe("consegnato");
    expect(customerOrderState(order({ status: "consegnato" }))).toBe("consegnato");
    expect(customerOrderState(order({ status: "chiuso" }))).toBe("consegnato");
  });
  it("è in arrivo se ready_at, prepared_at o in_carico_at sono valorizzati", () => {
    for (const patch of [{ readyAt: "2026-12-21T07:00:00Z" }, { preparedAt: "2026-12-21T07:00:00Z" }, { inCaricoAt: "2026-12-21T07:00:00Z" }]) {
      expect(customerOrderState(order(patch))).toBe("in_arrivo");
    }
  });
  it("altrimenti è in preparazione, anche se la consegna è segnata non consegnata", () => {
    expect(customerOrderState(order())).toBe("in_preparazione");
    expect(customerOrderState(order({ consegnaStato: "non_consegnato" }))).toBe("in_preparazione");
  });
});

describe("variazioni", () => {
  it("riga mancante: non disponibile", () => expect(lineVariation(line("missing", 5, null))).toBe("non_disponibile"));
  it("quantità preparata diversa dalla richiesta", () => {
    expect(lineVariation(line("confirmed", 8, 5))).toBe("quantita");
    expect(lineVariation(line("confirmed", 5, 5))).toBeNull();
  });
  it("una riga non ancora lavorata non è una variazione", () => expect(lineVariation(line("pending", 5, null))).toBeNull());
  it("attenzione per riga mancante, quantità diversa o mancata consegna", () => {
    expect(hasAttention(order({ lines: [line("missing", 5, null)] }))).toBe(true);
    expect(hasAttention(order({ lines: [line("confirmed", 8, 5)] }))).toBe(true);
    expect(hasAttention(order({ consegnaStato: "non_consegnato" }))).toBe(true);
    expect(hasAttention(order({ lines: [line("confirmed", 5, 5), line("pending", 2, null)] }))).toBe(false);
  });
});

describe("pillole e ordine di lettura", () => {
  const orders = [
    order(),
    order({ readyAt: "2026-12-21T07:00:00Z", lines: [line("missing", 2, null)] }),
    order({ consegnaStato: "consegnato" }),
    order({ deliveryDate: "2026-12-19" }),
    order({ deliveryDate: "2026-12-19", status: "consegnato" }),
    order({ deliveryDate: "2026-12-23" }),
    order({ status: "annullato" }),
  ];
  it("conta tutto il giorno, i ritardi non consegnati con oggi, mai gli annullati", () => {
    expect(pillCounts(orders, TODAY, TODAY)).toEqual({ oggi: 4, in_arrivo: 1, attenzione: 1, consegnati: 1, prossimi: 1 });
  });
  it("un giorno passato mostra solo i suoi ordini", () => {
    expect(pillCounts(orders, "2026-12-19", TODAY).oggi).toBe(2);
    expect(matchesPill(order({ deliveryDate: "2026-12-18" }), "oggi", "2026-12-19", TODAY)).toBe(false);
  });
  it("prima oggi, poi gli altri per data", () => {
    const sorted = [order({ deliveryDate: "2026-12-23" }), order({ deliveryDate: "2026-12-19" }), order()].sort((a, b) => compareUrgency(a, b, TODAY));
    expect(sorted.map((o) => o.deliveryDate)).toEqual([TODAY, "2026-12-19", "2026-12-23"]);
  });
});
