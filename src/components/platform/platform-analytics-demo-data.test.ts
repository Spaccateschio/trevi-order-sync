import { describe, expect, it } from "vitest";

import {
  ALL,
  DEFAULT_ANALYTICS_FILTERS,
  isBelowSellerThreshold,
  summarizeAnalytics,
  type DemoOrder,
} from "./platform-analytics-demo-data";

const line = (productId: string, sellerId: string, qty: number, price: number) => ({
  productId, sellerId, qty, price, ordered: qty * price, delivered: qty * price,
});
const order = (id: string, sellerId: string, buyerId: string, lines: DemoOrder["lines"], extra: Partial<DemoOrder> = {}): DemoOrder => ({
  id, day: 0, sellerId, buyerId, channel: "b2b", cancelled: false, seenMinutes: 10, deliveryHours: 20, onTime: true, lines, ...extra,
});

describe("analisi piattaforma (mockup)", () => {
  it("segnala i prezzi medi con meno di 3 venditori", () => {
    expect(isBelowSellerThreshold(2)).toBe(true);
    expect(isBelowSellerThreshold(3)).toBe(false);
    const summary = summarizeAnalytics(DEFAULT_ANALYTICS_FILTERS, [
      order("a", "s1", "b1", [line("p1", "s1", 10, 1), line("p2", "s1", 5, 2)]),
      order("b", "s2", "b3", [line("p1", "s2", 10, 2)]),
      order("c", "s3", "b5", [line("p1", "s3", 20, 1.5)]),
    ]);
    const arance = summary.productRows.find((row) => row.id === "p1");
    const limoni = summary.productRows.find((row) => row.id === "p2");
    expect(arance?.fewSellers).toBe(false);
    expect(arance?.avgPrice).toBe(1.5); // (10×1 + 10×2 + 20×1,5) / 40
    expect(arance?.minPrice).toBe(1);
    expect(arance?.maxPrice).toBe(2);
    expect(limoni?.fewSellers).toBe(true);
  });

  it("esclude l'azienda di prova finché non si accende l'interruttore", () => {
    const orders = [
      order("a", "s1", "b1", [line("p1", "s1", 10, 1)]),
      order("t", "s1", "b8", [line("p1", "s1", 10, 1)]),
    ];
    expect(summarizeAnalytics(DEFAULT_ANALYTICS_FILTERS, orders).totals.orders).toBe(1);
    expect(summarizeAnalytics({ ...DEFAULT_ANALYTICS_FILTERS, includeTest: true }, orders).totals.orders).toBe(2);
  });

  it("non somma mai quantità in unità di misura diverse", () => {
    const summary = summarizeAnalytics(DEFAULT_ANALYTICS_FILTERS, [
      order("a", "s1", "b1", [line("p1", "s1", 10, 1), line("p6", "s1", 3, 9), line("p4", "s1", 4, 2)]),
    ]);
    expect(summary.qtyByUm).toEqual([{ um: "kg", qty: 14 }, { um: "cassa", qty: 3 }]);
  });

  it("gli ordini annullati non entrano nei valori; i telefonici non hanno tempo di presa visione", () => {
    const summary = summarizeAnalytics({ ...DEFAULT_ANALYTICS_FILTERS, channel: ALL }, [
      order("a", "s1", "b1", [line("p1", "s1", 10, 1)], { seenMinutes: 30 }),
      order("b", "s1", "b1", [line("p1", "s1", 10, 1)], { channel: "telefonico", seenMinutes: null }),
      order("c", "s1", "b1", [line("p1", "s1", 99, 1)], { cancelled: true }),
    ]);
    expect(summary.totals.orders).toBe(2);
    expect(summary.totals.cancelled).toBe(1);
    expect(summary.totals.delivered).toBe(20);
    expect(summary.totals.avgSeenMinutes).toBe(30);
    expect(summary.totals.phonePct).toBe(50);
  });

  it("le aziende senza provincia o estere restano visibili in un gruppo proprio", () => {
    const summary = summarizeAnalytics(DEFAULT_ANALYTICS_FILTERS, [
      order("a", "s1", "b7", [line("p1", "s1", 10, 1)]),
      order("b", "s2", "b6", [line("p1", "s2", 10, 1)]),
    ]);
    expect(summary.geoRows.map((row) => row.area).sort()).toEqual(["Estero · FR", "Provincia non indicata"]);
  });
});
