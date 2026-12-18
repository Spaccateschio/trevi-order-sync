import { describe, expect, it } from "vitest";

import { bucketSeries, bucketSeriesByCompany, countTotal, monthOptions, monthRange, parseAdminSummary, parseSummarySearch, periodLabel, periodPresets, purchaseTotals, resolvePeriod } from "./admin-companies-summary";

describe("riepilogo aziende", () => {
  it("somma solo gli importi dei DDT e lascia «—» quando non ce ne sono", () => {
    expect(purchaseTotals([{ companyId: "a", total: 10.1, documents: 2 }, { companyId: "b", total: 20.2, documents: 1 }])).toEqual({ total: 30.3, documents: 3 });
    expect(purchaseTotals([{ companyId: "a", total: null, documents: 1 }])).toEqual({ total: null, documents: 1 });
    expect(purchaseTotals([])).toEqual({ total: null, documents: 0 });
  });

  it("tiene separate le righe con unità di misura diverse", () => {
    const summary = parseAdminSummary({
      topBought: [
        { code: "ZUC", unit: "kg", quantity: 12, total: 30 },
        { code: "ZUC", unit: "cassetta", quantity: 2, total: 28 },
        { code: "SENZA", unit: "kg" },
      ],
    });
    expect(summary?.topBought.map((row) => `${row.code}/${row.unit}/${row.quantity}`)).toEqual(["ZUC/kg/12", "ZUC/cassetta/2"]);
  });

  it("non inventa numeri da una risposta inattesa", () => {
    expect(parseAdminSummary(null)).toBeNull();
    const summary = parseAdminSummary({ byCompany: [{ companyId: "a", total: "12", documents: 1 }], orders: "3" });
    expect(summary?.byCompany[0]?.total).toBeNull();
    expect(summary?.orders).toBe(0);
  });

  it("periodo: mese in corso predefinito, date invertite scambiate", () => {
    expect(resolvePeriod({}, "2026-02-17")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(resolvePeriod({ dal: "2026-03-10", al: "2026-01-05" }, "2026-02-17")).toEqual({ from: "2026-01-05", to: "2026-03-10" });
    expect(monthRange("2024-02")).toEqual({ from: "2024-02-01", to: "2024-02-29" });
    expect(monthOptions("2026-01-15", 3)).toEqual(["2026-01", "2025-12", "2025-11"]);
  });

  it("filtri dall'indirizzo: valori non validi ignorati", () => {
    expect(parseSummarySearch({ azienda: "x", dal: "2026-13-40", al: "2026-01-31" })).toEqual({ al: "2026-01-31" });
    expect(parseSummarySearch({ azienda: "01000000-0000-4000-8000-000000000101" })).toEqual({ azienda: "01000000-0000-4000-8000-000000000101" });
  });

  it("grafico: giorno per giorno nei periodi corti, mese per mese in quelli lunghi", () => {
    const daily = [{ day: "2026-01-02", total: 10, documents: 1 }, { day: "2026-01-02", total: 5.5, documents: 1 }, { day: "2026-02-10", total: 4, documents: 1 }];
    const short = bucketSeries(daily, "2026-01-01", "2026-01-03");
    expect(short.grain).toBe("giorno");
    expect(short.points).toEqual([{ key: "2026-01-01", total: 0, documents: 0 }, { key: "2026-01-02", total: 15.5, documents: 2 }, { key: "2026-01-03", total: 0, documents: 0 }]);
    const long = bucketSeries(daily, "2026-01-01", "2026-04-30");
    expect(long.grain).toBe("mese");
    expect(long.points.map((point) => `${point.key}:${point.total}`)).toEqual(["2026-01:15.5", "2026-02:4", "2026-03:0", "2026-04:0"]);
  });

  it("dashboard amministratore: dato assente resta sconosciuto, gli ordini non hanno mai importi", () => {
    const old = parseAdminSummary({ orders: 2 });
    expect(old?.lists).toBeNull();
    expect(countTotal(old?.inventories ?? null)).toBeNull();
    const summary = parseAdminSummary({
      lists: [{ companyId: "a", count: 2 }, { companyId: "b", count: 1 }],
      inventories: [],
      recent: [{ kind: "ordine", date: "2026-01-05", companyId: "a", number: "ORD-1", total: 99 }, { kind: "ddt", date: "2026-01-04", companyId: "b", number: "7", total: 12.5 }, { kind: "altro", date: "2026-01-04", companyId: "b" }],
    });
    expect(countTotal(summary?.lists ?? null)).toBe(3);
    expect(countTotal(summary?.inventories ?? null)).toBe(0);
    expect(summary?.recent?.map((row) => `${row.kind}:${row.total}`)).toEqual(["ordine:null", "ddt:12.5"]);
    expect(parseSummarySearch({ ambito: "tutte" })).toEqual({ ambito: "tutte" });
    expect(parseSummarySearch({ ambito: "altro" })).toEqual({});
  });

  it("grafico diviso per azienda: ogni azienda nella sua colonna", () => {
    const series = bucketSeriesByCompany([{ day: "2026-01-02", companyId: "a", total: 10 }, { day: "2026-01-02", companyId: "b", total: 4 }, { day: "2026-01-03", companyId: "a", total: 1.5 }, { day: "2026-01-03", companyId: "zzz", total: 9 }], ["a", "b"], "2026-01-02", "2026-01-03");
    expect(series.points).toEqual([{ key: "2026-01-02", a0: 10, a1: 4 }, { key: "2026-01-03", a0: 1.5, a1: 0 }]);
  });

  it("il pulsante Periodo propone mese e anno, corrente e scorso, e mostra un solo testo", () => {
    expect(periodPresets("2026-12-18").map((item) => [item.label, item.from, item.to])).toEqual([
      ["Mese corrente", "2026-12-01", "2026-12-31"],
      ["Mese scorso", "2026-11-01", "2026-11-30"],
      ["Anno corrente", "2026-01-01", "2026-12-31"],
      ["Anno scorso", "2025-01-01", "2025-12-31"],
    ]);
    expect(periodPresets("2027-01-05")[1]).toMatchObject({ from: "2026-12-01", to: "2026-12-31" });
    expect(periodLabel({ from: "2026-12-01", to: "2026-12-31" }, "2026-12-18")).toBe("Mese corrente");
    expect(periodLabel({ from: "2026-10-01", to: "2026-10-31" }, "2026-12-18")).toBe("Ottobre 2026");
    expect(periodLabel({ from: "2026-10-03", to: "2026-10-20" }, "2026-12-18")).toBe("03/10/26 – 20/10/26");
  });
});
