import { describe, expect, it } from "vitest";

import { mergeCardMove, moveCard, sortCards, type OrderableCard } from "./card-order";

const card = (id: string, name: string, category = "Frutta", sector = "Cucina", supplier = "trevi srl"): OrderableCard => ({ id, name, category, sector, supplier });
const cards = [card("a", "Limoni"), card("b", "Aglio", "Verdura", "Cucina", "Ortofrutta Rossi"), card("c", "Kiwi", "Frutta", "Bar")];
const ids = (list: OrderableCard[]) => list.map((item) => item.id).join("");

describe("ordine delle card", () => {
  it("posizione personalizzata: segue la sequenza scelta e mette in fondo i prodotti nuovi", () => {
    expect(ids(sortCards(cards, "personalizzata", ["c", "a"]))).toBe("cab");
  });
  it("alfabetico", () => expect(ids(sortCards(cards, "alfabetico", ["c", "a"]))).toBe("bca"));
  it("per categoria, settore e fornitore: gruppi in ordine e dentro il gruppo per nome", () => {
    expect(ids(sortCards(cards, "categoria", []))).toBe("cab");
    expect(ids(sortCards(cards, "settore", []))).toBe("cba");
    expect(ids(sortCards(cards, "fornitore", []))).toBe("bca");
  });
  it("sposta sopra, sotto e in cima senza uscire dai limiti", () => {
    expect(moveCard(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
    expect(moveCard(["a", "b", "c"], "a", 1)).toEqual(["b", "a", "c"]);
    expect(moveCard(["a", "b", "c"], "c", "top")).toEqual(["c", "a", "b"]);
    expect(moveCard(["a", "b", "c"], "a", -1)).toEqual(["a", "b", "c"]);
    expect(moveCard(["a", "b", "c"], "c", 1)).toEqual(["a", "b", "c"]);
  });
});

it("spostare con filtri conserva prodotti nascosti e non duplica le card dello stesso prodotto", () => {
  expect(mergeCardMove(["a", "hidden", "b"], ["a", "b", "b"], "b", "top")).toEqual(["b", "hidden", "a"]);
});
it("ripristino alfabetico non dipende dalla sequenza personalizzata", () => {
  expect(ids(sortCards(cards, "alfabetico", []))).toBe("bca");
});
