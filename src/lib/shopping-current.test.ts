import { describe, expect, it } from "vitest";

import { parseShoppingCurrent, sentOrderText, shoppingCardText, shoppingCurrentOpensList, type ShoppingCurrent } from "./shopping-current";

const base: ShoppingCurrent = { state: "corrente", listId: "L1", deliveryDate: "2026-12-10", today: "2026-12-09", total: 11, withQuantity: 8, toOrder: 8, suppliers: [], sentAt: null };

describe("card Home della Lista della Spesa", () => {
  it("lista con quantità da ordinare: numero e «8 da ordinare su 11 prodotti»", () => {
    expect(shoppingCardText(base)).toEqual({ value: "8", alert: null, description: "8 da ordinare su 11 prodotti" });
  });
  it("lista ancora vuota: «Nessuna quantità inserita»", () => {
    expect(shoppingCardText({ ...base, state: "vuota", withQuantity: 0, toOrder: 0 })).toEqual({ value: null, alert: null, description: "Nessuna quantità inserita" });
  });
  it("ordine già inviato: non è da acquistare, mostra fornitore e data", () => {
    const sent = { ...base, state: "ordine_inviato" as const, toOrder: 0, suppliers: ["Ortofrutta Rossi"], sentAt: "2026-12-08T21:52:36Z" };
    expect(shoppingCardText(sent)).toEqual({ value: null, alert: null, description: "Ordine inviato a Ortofrutta Rossi il 8/12" });
    expect(shoppingCurrentOpensList(sent)).toBeNull();
  });
  it("più fornitori: il primo e quanti altri", () => {
    expect(sentOrderText(["A", "B", "C"])).toBe("Ordini inviati a A e altri 2");
    expect(sentOrderText(["A", "B"])).toBe("Ordini inviati a A e un altro");
  });
  it("consegna passata senza ordine inviato: «Lista di ieri da chiudere» al posto del numero", () => {
    const old = { ...base, state: "da_chiudere" as const, deliveryDate: "2026-12-08" };
    expect(shoppingCardText(old)).toEqual({ value: null, alert: "Lista di ieri da chiudere", description: "Consegna del 8/12 già passata" });
    expect(shoppingCardText({ ...old, deliveryDate: "2026-12-05" })?.alert).toBe("Lista del 5/12 da chiudere");
    expect(shoppingCurrentOpensList(old)).toBe("L1");
  });
  it("nessuna lista aperta e dato non arrivato", () => {
    expect(shoppingCardText({ ...base, state: "nessuna", listId: null })?.description).toBe("Nessuna lista aperta");
    expect(shoppingCardText(null)).toBeNull();
  });
});

describe("lettura dal database", () => {
  it("riconosce solo gli stati previsti", () => {
    expect(parseShoppingCurrent({ state: "boh" })).toBeNull();
    expect(parseShoppingCurrent({ state: "corrente", listId: "L1", total: 11, withQuantity: 8, toOrder: "3", suppliers: ["A", 1] }))
      .toMatchObject({ state: "corrente", listId: "L1", total: 11, toOrder: 3, suppliers: ["A"] });
  });
  it("la pagina apre la stessa lista della Home quando c'è lavoro", () => {
    expect(shoppingCurrentOpensList(base)).toBe("L1");
    expect(shoppingCurrentOpensList({ ...base, state: "vuota" })).toBe("L1");
    expect(shoppingCurrentOpensList({ ...base, state: "nessuna", listId: null })).toBeNull();
  });
});
