import { describe, expect, it } from "vitest";

import { dailyCounts, dailyDeliveries, issueLabel, lastRomeDays, linesAmountCents, romeDay, topProducts, type HomeDeliveredDoc } from "./home-summary";

const line = (description: string, qty: number, um: string, total: number) => ({ description, qty, um, total });

describe("riepilogo Home", () => {
  it("usa il giorno di Roma, non quello UTC", () => {
    expect(romeDay("2026-12-03T23:30:00Z")).toBe("2026-12-04");
    expect(romeDay("2026-07-01T21:59:00Z")).toBe("2026-07-01");
    expect(romeDay("2026-07-01T22:00:00Z")).toBe("2026-07-02");
  });

  it("elenca gli ultimi 7 giorni fino a oggi compreso", () => {
    const days = lastRomeDays(new Date("2026-12-04T18:00:00Z"));
    expect(days).toHaveLength(7);
    expect(days[0]).toBe("2026-11-28");
    expect(days[6]).toBe("2026-12-04");
  });

  it("somma lines[].total senza IVA: DDT 16994 = 55,15 €", () => {
    expect(linesAmountCents([line("a", 1, "kg", 20.1), line("b", 1, "kg", 30.05), line("c", 1, "cs", 5)])).toBe(5515);
  });

  it("raggruppa consegne e importi per giorno di consegna", () => {
    const days = lastRomeDays(new Date("2026-12-04T18:00:00Z"));
    const docs: HomeDeliveredDoc[] = [
      { consegnaAt: "2026-12-04T08:00:00Z", lines: [line("a", 1, "kg", 10.5)] },
      { consegnaAt: "2026-12-03T23:30:00Z", lines: [line("a", 1, "kg", 4.5)] },
      { consegnaAt: "2026-12-03T10:00:00Z", lines: [line("a", 1, "kg", 7)] },
      { consegnaAt: "2026-11-20T10:00:00Z", lines: [line("a", 1, "kg", 99)] },
    ];
    const result = dailyDeliveries(docs, days);
    expect(result[6]).toEqual({ day: "2026-12-04", count: 2, amount: 15 });
    expect(result[5]).toEqual({ day: "2026-12-03", count: 1, amount: 7 });
    expect(result.reduce((s, d) => s + d.count, 0)).toBe(3);
  });

  it("non somma unità diverse dello stesso prodotto e ordina per quantità", () => {
    const docs: HomeDeliveredDoc[] = [
      { consegnaAt: "2026-12-04T08:00:00Z", lines: [line("Mele Golden", 10, "kg", 1), line("Mele Golden", 3, "cs", 1), line("Pere", 4, "kg", 1)] },
      { consegnaAt: "2026-12-04T09:00:00Z", lines: [line("mele golden ", 5.5, "KG", 1), { description: null, qty: 100, um: "kg", total: 1 }] },
    ];
    expect(topProducts(docs)).toEqual([
      { description: "Mele Golden", unit: "kg", quantity: 15.5 },
      { description: "Pere", unit: "kg", quantity: 4 },
      { description: "Mele Golden", unit: "cs", quantity: 3 },
    ]);
    expect(topProducts(docs, 1)).toHaveLength(1);
  });

  it("conta gli ordini pronti per giorno", () => {
    const days = lastRomeDays(new Date("2026-12-04T18:00:00Z"));
    const result = dailyCounts(["2026-12-04T07:00:00Z", "2026-12-04T09:00:00Z", "2026-12-02T09:00:00Z"], days);
    expect(result[6]!.count).toBe(2);
    expect(result[4]!.count).toBe(1);
  });

  it("riga di Attenzione con numero Danea o numero ordine", () => {
    expect(issueLabel({ danea_number: 16994, order_number: "ORD-2026-00028" })).toBe("Ordine 16994 da controllare");
    expect(issueLabel({ danea_number: null, order_number: "ORD-2026-00028" })).toBe("Ordine ORD-2026-00028 da controllare");
  });
});
