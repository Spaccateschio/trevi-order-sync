import { describe, expect, it } from "vitest";

import { deliveryCounts, deliveryCustomer, deliveryState, deliveryTime, filterDeliveries, isDay, shiftDay, todayInRome, type DeliveryDoc } from "./deliveries-list";

const doc = (over: Partial<DeliveryDoc>): DeliveryDoc => ({
  id: "d", docType: "ddt", docNumber: "100", docDate: "2026-12-21", customerCode: "C001", buyerName: null, purchaseOrderId: null,
  linkStatus: "collegato", preparedAt: null, inCaricoAt: null, consegnaStato: null, consegnaAt: null, ...over,
});
const T = "2026-12-21T08:00:00Z";

describe("stato della consegna", () => {
  it("l'esito ha la precedenza su in carico e preparato", () => {
    expect(deliveryState(doc({ consegnaStato: "consegnato", inCaricoAt: T, preparedAt: T }))).toBe("consegnato");
    expect(deliveryState(doc({ consegnaStato: "non_consegnato", inCaricoAt: T, preparedAt: T }))).toBe("non_consegnato");
  });
  it("in carico prima di preparato, poi ricevuto", () => {
    expect(deliveryState(doc({ inCaricoAt: T, preparedAt: T }))).toBe("in_carico");
    expect(deliveryState(doc({ preparedAt: T }))).toBe("preparato");
    expect(deliveryState(doc({}))).toBe("ricevuto");
  });
});

describe("cliente, contatori e filtri", () => {
  const docs = [
    doc({ id: "1", buyerName: "Albergo Esempio S.r.l.", consegnaStato: "consegnato", docNumber: "1520" }),
    doc({ id: "2", customerCode: "C0412", consegnaStato: "non_consegnato", linkStatus: "da_controllare", docNumber: "1521" }),
    doc({ id: "3", customerCode: "C0500", inCaricoAt: T, linkStatus: "da_controllare", docNumber: "1522" }),
    doc({ id: "4", buyerName: "Bar Esempio S.n.c.", preparedAt: T, docNumber: "1523" }),
  ];
  it("nome dell'azienda collegata, altrimenti codice cliente", () => {
    expect(deliveryCustomer(docs[0]!)).toBe("Albergo Esempio S.r.l.");
    expect(deliveryCustomer(docs[1]!)).toBe("C0412");
  });
  it("conta totale, consegnati, non consegnati e da controllare", () => {
    expect(deliveryCounts(docs)).toEqual({ total: 4, delivered: 1, notDelivered: 1, toReview: 2 });
  });
  it("filtra per stato e cerca per cliente o numero", () => {
    expect(filterDeliveries(docs, "", "tutti")).toHaveLength(4);
    expect(filterDeliveries(docs, "", "consegnati").map((d) => d.id)).toEqual(["1"]);
    expect(filterDeliveries(docs, "", "non_consegnati").map((d) => d.id)).toEqual(["2"]);
    expect(filterDeliveries(docs, "", "in_carico").map((d) => d.id)).toEqual(["3"]);
    expect(filterDeliveries(docs, "albergo", "tutti").map((d) => d.id)).toEqual(["1"]);
    expect(filterDeliveries(docs, "1523", "tutti").map((d) => d.id)).toEqual(["4"]);
    expect(filterDeliveries(docs, "c0412", "consegnati")).toHaveLength(0);
  });
});

describe("giorni a Roma", () => {
  it("oggi segue il fuso di Roma anche a cavallo della mezzanotte", () => {
    expect(todayInRome(new Date("2026-12-21T23:30:00Z"))).toBe("2026-12-22");
    expect(todayInRome(new Date("2026-07-01T21:59:00Z"))).toBe("2026-07-01");
  });
  it("giorno precedente e successivo attraversano mese e anno", () => {
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("accetta solo date vere", () => {
    expect(isDay("2026-12-21")).toBe(true);
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("21/12/2026")).toBe(false);
  });
  it("orario di consegna in ora italiana", () => {
    expect(deliveryTime("2026-12-21T09:42:00Z")).toBe("10:42");
    expect(deliveryTime(null)).toBeNull();
  });
});
