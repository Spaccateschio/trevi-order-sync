import { expect, it } from "vitest";
import { changeTareCount, summedTares } from "./preparation-tares";
it("somma una cassetta e un bauletto senza sostituirli", () => {
  const counts = changeTareCount(changeTareCount({}, "cassetta", 1), "bauletto", 1);
  expect(summedTares(counts, { cassetta: 0.5, bauletto: 0.3 })).toEqual({ totalKg: 0.8, containers: 2, tareId: null });
});
it("ogni clic aggiunge una tara dello stesso tipo", () => {
  expect(summedTares(changeTareCount({ cassetta: 1, bauletto: 1 }, "cassetta", 1), { cassetta: 0.5, bauletto: 0.3 }).totalKg).toBe(1.3);
});
it("meno riduce solo la tara scelta e non scende sotto zero", () => {
  expect(changeTareCount({ cassetta: 1, bauletto: 2 }, "cassetta", -1)).toEqual({ bauletto: 2 });
  expect(changeTareCount({}, "cassetta", -1)).toEqual({});
});
it("azzerare elimina tutto il totale", () => {
  expect(summedTares({}, { cassetta: 0.5 })).toEqual({ totalKg: 0, containers: 0, tareId: null });
});
it("tara manuale si somma alle tare salvate", () => {
  expect(summedTares({ cassetta: 1, other: 1 }, { cassetta: 0.5, other: 0.25 }).totalKg).toBe(0.75);
});
it("una sola tara conserva il suo identificativo, quelle miste no", () => {
  expect(summedTares({ cassetta: 2 }, { cassetta: 0.5 }).tareId).toBe("cassetta");
  expect(summedTares({ other: 1 }, { other: 0.25 }).tareId).toBeNull();
});
