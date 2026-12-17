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
} from "./all-companies-preview";

describe("Tutte le aziende (anteprima)", () => {
  test("gli ordini delle tre aziende stanno in un solo elenco e il filtro tiene solo l'azienda scelta", () => {
    expect(mergedOrders(PREVIEW_ORDERS, ALL)).toHaveLength(PREVIEW_ORDERS.length);
    const alder = mergedOrders(PREVIEW_ORDERS, "alder");
    expect(alder.map((order) => order.number)).toEqual(["ORD 412", "ORD 405"]);
  });

  test("il saldo totale è la somma dei residui di tutte le aziende", () => {
    const totals = balanceTotals(PREVIEW_DOCUMENTS, PREVIEW_COMPANIES);
    expect(totals.toPay).toBe(1149.45);
    expect(totals.rows.find((row) => row.companyId === "rip-sas")?.toPay).toBe(388.9);
  });

  test("il riepilogo conta ordini aperti senza i consegnati", () => {
    expect(companyOverview("rip-sas", PREVIEW_LISTS, PREVIEW_ORDERS)).toEqual({ openList: false, toOrder: 0, openOrders: 1, deliveriesToday: 0 });
  });

  test("la campanella conta i non letti di tutte le aziende e li mette per primi", () => {
    expect(unreadCount(PREVIEW_NOTICES)).toBe(3);
    const list = mergedNotices(PREVIEW_NOTICES, ALL);
    expect(list.slice(0, 3).every((notice) => notice.unread)).toBe(true);
  });
});
