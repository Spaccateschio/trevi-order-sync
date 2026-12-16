import { describe, expect, it } from "vitest";

import { guardedComparison, liveTrend, shares, waitingLabel, whenLabel, type ActivityDay } from "./market-live";

const day = (index: number, orders: number | null): ActivityDay => ({
  day: new Date(Date.UTC(2026, 11, 3 + index)).toISOString().slice(0, 10), orders, companies: orders, sellers: null, users: 1, visits: 2,
});
const series = (previous: (number | null)[], current: (number | null)[]) => [...previous, ...current].map((value, index) => day(index, value));

describe("letture reali del mercato", () => {
  it("periodo scelto e precedente mostrabili: totale, confronto e una linea per ciascuno", () => {
    const trend = liveTrend(series([1, 1, 1, 1, 1, 1, 4], [2, 2, 2, 2, 2, 2, 8]), 7, (d) => d.orders);
    expect(trend?.total).toBe(20);
    expect(trend?.before).toBe(10);
    expect(trend?.comparison.percent).toBe(100);
    expect(trend?.points).toHaveLength(7);
    expect(trend?.points[6]).toMatchObject({ label: "16/12", attuale: 8, precedente: 4 });
  });
  it("periodo scelto sotto soglia (null dal database): nessun numero esce", () => {
    expect(liveTrend(series([1, 1, 1, 1, 1, 1, 1], [null, null, null, null, null, null, null]), 7, (d) => d.orders)).toBeNull();
    expect(liveTrend(series([1, 1, 1, 1, 1, 1, 1], [2, 2, 2, null, 2, 2, 2]), 7, (d) => d.orders)).toBeNull();
  });
  it("periodo precedente sotto soglia: resta il totale, senza confronto né linea", () => {
    const trend = liveTrend(series([null, null, null, null, null, null, null], [1, 1, 1, 1, 1, 1, 1]), 7, (d) => d.orders);
    expect(trend?.total).toBe(7);
    expect(trend?.before).toBeNull();
    expect(trend?.comparison.percent).toBeNull();
    expect(trend?.points.every((point) => point.precedente === null)).toBe(true);
  });
  it("un confronto senza periodo precedente non inventa percentuali", () => {
    expect(guardedComparison(10, null)).toEqual({ delta: 0, percent: null, direction: "uguale" });
    expect(guardedComparison(10, 5).percent).toBe(100);
  });
  it("orario dell'ultimo aggiornamento nel giorno di Roma", () => {
    const now = new Date("2026-12-16T10:00:00Z");
    expect(whenLabel("2026-12-16T05:30:00Z", now)).toBe("oggi 06:30");
    expect(whenLabel("2026-12-15T18:40:00Z", now)).toBe("ieri 19:40");
    expect(whenLabel(null, now)).toBe("mai");
  });
  it("attesa della richiesta più vecchia", () => {
    const now = new Date("2026-12-16T10:00:00Z");
    expect(waitingLabel("2026-12-14T09:00:00Z", now)).toBe("La più vecchia aspetta da 2 giorni");
    expect(waitingLabel("2026-12-16T09:00:00Z", now)).toBe("La più vecchia è di oggi");
  });
  it("quote su 100", () => {
    expect(shares([{ label: "a", visits: 3 }, { label: "b", visits: 1 }])).toEqual([{ label: "a", share: 75 }, { label: "b", share: 25 }]);
    expect(shares([])).toEqual([]);
  });
});
