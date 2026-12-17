import { describe, expect, test } from "vitest";

import {
  ALL,
  PREVIEW_COMPANIES,
  PREVIEW_DOCUMENTS,
  PREVIEW_LISTS,
  PREVIEW_NOTICES,
  PREVIEW_ORDERS,
  balanceTotals,
  companyOverview,
  mergedNotices,
  mergedOrders,
  unreadCount,
} from "./admin-dashboard-preview";

describe("Dashboard amministratore (bozza)", () => {
  test("gli ordini delle tre aziende stanno in un solo elenco e il filtro isola l'azienda scelta", () => {
    expect(mergedOrders(PREVIEW_ORDERS, ALL)).toHaveLength(PREVIEW_ORDERS.length);
    expect(mergedOrders(PREVIEW_ORDERS, "alder").map((order) => order.number)).toEqual(["ORD 412", "ORD 405"]);
  });

  test("il saldo totale è la somma dei residui, senza errori di arrotondamento", () => {
    const totals = balanceTotals(PREVIEW_DOCUMENTS, PREVIEW_COMPANIES);
    expect(totals.toPay).toBe(1149.45);
    expect(totals.rows.find((row) => row.companyId === "rip-sas")?.toPay).toBe(388.9);
  });

  test("il riepilogo di ogni azienda esclude gli ordini consegnati dagli aperti", () => {
    expect(companyOverview("rip-sas", PREVIEW_LISTS, PREVIEW_ORDERS)).toEqual({ openList: false, toOrder: 0, openOrders: 1, deliveriesToday: 0 });
  });

  test("gli avvisi non letti di tutte le aziende vengono prima, senza segnarli come letti", () => {
    expect(unreadCount(PREVIEW_NOTICES)).toBe(3);
    expect(mergedNotices(PREVIEW_NOTICES, ALL).slice(0, 3).every((notice) => notice.unread)).toBe(true);
  });
});
