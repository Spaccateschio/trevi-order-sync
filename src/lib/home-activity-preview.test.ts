import { expect, it } from "vitest";

import { deliveriesCardText, preparationCardText, shoppingCardText } from "./home-activity-preview";

const TODAY = "2026-12-09";

it("lista con consegna oggi o futura: numero e «8 da ordinare su 11 prodotti»", () => {
  for (const deliveryDate of ["2026-12-09", "2026-12-10", null]) {
    expect(shoppingCardText({ deliveryDate, withQuantity: 8, total: 11 }, TODAY)).toEqual({ value: "8", alert: null, description: "8 da ordinare su 11 prodotti" });
  }
});

it("lista di oggi senza quantità: «Nessuna quantità inserita»", () => {
  expect(shoppingCardText({ deliveryDate: "2026-12-10", withQuantity: 0, total: 11 }, TODAY)).toEqual({ value: "0", alert: null, description: "Nessuna quantità inserita" });
});

it("unica lista aperta con consegna passata: avviso al posto del numero, le sue 8 quantità non si contano", () => {
  expect(shoppingCardText({ deliveryDate: "2026-12-08", withQuantity: 8, total: 11 }, TODAY)).toEqual({ value: null, alert: "Lista di ieri da chiudere", description: "Consegna del 8/12 già passata" });
  expect(shoppingCardText({ deliveryDate: "2026-12-05", withQuantity: 8, total: 11 }, TODAY).alert).toBe("Lista del 5/12 da chiudere");
});

it("nessuna lista aperta: nessun numero", () => {
  expect(shoppingCardText(null, TODAY)).toEqual({ value: null, alert: null, description: "Nessuna lista aperta" });
});

it("Preparazione: conta solo oggi; gli arretrati sono un avviso, mai sommati al numero", () => {
  expect(preparationCardText({ todo: 3, total: 12, overdue: 0, oldestOverdueDay: null }, TODAY)).toEqual({ value: "3", alert: null, description: "3 da preparare su 12 ordini di oggi" });
  expect(preparationCardText({ todo: 0, total: 12, overdue: 0, oldestOverdueDay: null }, TODAY)).toEqual({ value: "0", alert: null, description: "Nessun ordine da preparare" });
  expect(preparationCardText({ todo: 0, total: 0, overdue: 2, oldestOverdueDay: "2026-12-08" }, TODAY)).toEqual({ value: null, alert: "2 ordini di ieri da chiudere", description: "Nessun ordine per oggi" });
  expect(preparationCardText({ todo: 3, total: 12, overdue: 1, oldestOverdueDay: "2026-12-04" }, TODAY)).toEqual({ value: "3", alert: null, description: "3 da preparare su 12 ordini di oggi · 1 arretrato" });
});

it("Consegne: stesso criterio; i DDT senza stato non diventano «da consegnare»", () => {
  expect(deliveriesCardText({ todo: 5, total: 77, overdue: 0, oldestOverdueDay: null, unreported: 0 }, TODAY)).toEqual({ value: "5", alert: null, description: "5 da consegnare su 77 DDT di oggi" });
  expect(deliveriesCardText({ todo: 0, total: 77, overdue: 0, oldestOverdueDay: null, unreported: 67 }, TODAY)).toEqual({ value: null, alert: null, description: "Stato non comunicato per 67 DDT" });
  expect(deliveriesCardText({ todo: 0, total: 0, overdue: 4, oldestOverdueDay: "2026-12-08", unreported: 0 }, TODAY).alert).toBe("4 DDT di ieri da chiudere");
});
