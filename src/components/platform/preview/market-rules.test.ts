import { describe, expect, it } from "vitest";

import { bucketFromEnd, comparePeriods, guard, mergeSmallGroups, MIN_COMPANIES, rankGuarded, splitPeriods, toPeriod, weightedAverage } from "./market-rules";

describe("regole delle analisi piattaforma", () => {
  it("mostra un valore solo con almeno 5 aziende distinte", () => {
    expect(MIN_COMPANIES).toBe(5);
    expect(guard(12.5, 5)).toEqual({ ok: true, value: 12.5 });
    expect(guard(12.5, 4)).toEqual({ ok: false });
    expect(guard(12.5, 0)).toEqual({ ok: false });
  });

  it("sotto soglia il numero non esce dalla regola e la riga finisce in fondo", () => {
    const rows = [{ name: "a", companies: 3, qty: 900 }, { name: "b", companies: 8, qty: 100 }, { name: "c", companies: 5, qty: 400 }];
    const ranked = rankGuarded(rows, (row) => row.qty);
    expect(ranked.map((row) => row.name)).toEqual(["c", "b", "a"]);
    expect(ranked[2]?.shown).toEqual({ ok: false });
  });

  it("confronta col periodo precedente e non inventa percentuali senza periodo precedente", () => {
    expect(comparePeriods(120, 100)).toEqual({ delta: 20, percent: 20, direction: "su" });
    expect(comparePeriods(90, 100)).toEqual({ delta: -10, percent: -10, direction: "giu" });
    expect(comparePeriods(7, 0)).toEqual({ delta: 7, percent: null, direction: "su" });
    expect(comparePeriods(0, 0).direction).toBe("uguale");
  });

  it("il periodo precedente sono i giorni subito prima, della stessa lunghezza", () => {
    const daily = Array.from({ length: 20 }, (_, index) => index + 1);
    expect(splitPeriods(daily, 7)).toEqual({ current: [14, 15, 16, 17, 18, 19, 20], previous: [7, 8, 9, 10, 11, 12, 13] });
  });

  it("raggruppa dalla fine: il punto più recente è completo", () => {
    expect(bucketFromEnd([1, 2, 3, 4, 5], 2)).toEqual([1, 5, 9]);
  });

  it("il prezzo medio è pesato sulle quantità", () => {
    expect(weightedAverage([{ price: 1, quantity: 300 }, { price: 2, quantity: 100 }])).toBe(1.25);
    expect(weightedAverage([])).toBeNull();
  });

  it("una fascia sotto soglia si unisce alla vicina, così non si ricava per differenza", () => {
    expect(mergeSmallGroups([{ label: "pochi", companies: 7 }, { label: "medi", companies: 5 }, { label: "molti", companies: 3 }]))
      .toEqual([{ label: "pochi", companies: 7 }, { label: "medi + molti", companies: 8 }]);
    expect(mergeSmallGroups([{ label: "a", companies: 2 }, { label: "b", companies: 1 }])).toEqual([{ label: "a + b", companies: 3 }]);
  });

  it("un periodo non previsto torna a 30 giorni", () => {
    expect(toPeriod("90")).toBe(90);
    expect(toPeriod("12")).toBe(30);
    expect(toPeriod(undefined)).toBe(30);
  });
});
