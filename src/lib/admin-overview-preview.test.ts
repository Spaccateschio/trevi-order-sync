import { describe, expect, test } from "vitest";

import {
  OVERVIEW_COMPANIES as companies,
  OVERVIEW_DOCUMENTS as documents,
  OVERVIEW_MEMBERS,
  OVERVIEW_ORDERS as orders,
  OVERVIEW_PURCHASES,
  OVERVIEW_SITES as sites,
  canOpenSite,
  dailySpend,
  filterByScope,
  groupSitesByCompany,
  overviewTotals,
  pricesVisibleInSite,
  scopeFromValue,
  scopeToValue,
  showsGroupDashboard,
  topPurchases,
  visibleSites,
  type OverviewScope,
} from "./admin-overview-preview";

const member = (id: string) => {
  const found = OVERVIEW_MEMBERS.find((m) => m.id === id);
  if (!found) throw new Error(id);
  return found;
};
const site = (id: string) => {
  const found = sites.find((s) => s.id === id);
  if (!found) throw new Error(id);
  return found;
};
const totals = (scope: OverviewScope) => overviewTotals(documents, orders, scope, sites);
const cents = (n: number) => Math.round(n * 100);

describe("filtro Tutti / azienda / locale", () => {
  test("«Tutti» è la somma delle aziende", () => {
    const all = totals({ kind: "tutti" });
    const perCompany = companies.map((c) => totals({ kind: "azienda", companyId: c.id }));
    expect(cents(all.spent)).toBe(perCompany.reduce((t, x) => t + cents(x.spent), 0));
    expect(cents(all.toPay)).toBe(perCompany.reduce((t, x) => t + cents(x.toPay), 0));
    expect(all.documents).toBe(14);
    expect(all.openOrders).toBe(7);
  });

  test("un'azienda è la somma dei suoi locali", () => {
    const company = totals({ kind: "azienda", companyId: "trevi" });
    const perSite = sites.filter((s) => s.companyId === "trevi").map((s) => totals({ kind: "locale", siteId: s.id }));
    expect(perSite).toHaveLength(4);
    expect(cents(company.spent)).toBe(perSite.reduce((t, x) => t + cents(x.spent), 0));
    expect(company.openOrders).toBe(perSite.reduce((t, x) => t + x.openOrders, 0));
  });

  test("un locale conta solo i propri documenti e ordini", () => {
    expect(totals({ kind: "locale", siteId: "alder-bar" })).toEqual({ spent: 216.5, toPay: 84.5, documents: 2, openOrders: 1 });
    expect(filterByScope(documents, { kind: "locale", siteId: "alder-bar" }, sites).map((d) => d.id)).toEqual(["d01", "d02"]);
    expect(filterByScope(documents, { kind: "locale", siteId: "non-esiste" }, sites)).toEqual([]);
  });

  test("il valore del menu torna allo stesso filtro", () => {
    const scopes: OverviewScope[] = [{ kind: "tutti" }, { kind: "azienda", companyId: "alder" }, { kind: "locale", siteId: "trevi-sala" }];
    for (const scope of scopes) expect(scopeFromValue(scopeToValue(scope))).toEqual(scope);
  });

  test("grafici: spesa per giorno fino a oggi e prodotti più acquistati sommati", () => {
    const days = dailySpend(filterByScope(documents, { kind: "locale", siteId: "alder-bar" }, sites));
    expect(days).toHaveLength(7);
    expect(days.at(-1)).toEqual({ daysAgo: 0, value: 84.5 });
    expect(days.find((d) => d.daysAgo === 3)?.value).toBe(132);
    expect(topPurchases(OVERVIEW_PURCHASES, 1)).toEqual([{ product: "Limoni", unit: "kg", quantity: 75 }]);
  });
});

describe("locali visibili per ruolo", () => {
  test("l'amministratore vede tutti gli otto locali e la dashboard di gruppo", () => {
    expect(visibleSites(member("owner"), sites)).toHaveLength(8);
    expect(showsGroupDashboard(member("owner"))).toBe(true);
  });

  test("il collaboratore vede solo i locali assegnati e nessuna dashboard di gruppo", () => {
    expect(visibleSites(member("giulia"), sites).map((s) => s.id)).toEqual(["alder-bar"]);
    expect(visibleSites(member("marco"), sites).map((s) => s.id)).toEqual(["alder-cucina", "trevi-manthia"]);
    expect(showsGroupDashboard(member("giulia"))).toBe(false);
  });

  test("un locale non assegnato non è apribile", () => {
    expect(canOpenSite(member("giulia"), "alder-bar", sites)).toBe(true);
    expect(canOpenSite(member("giulia"), "alder-cucina", sites)).toBe(false);
    expect(canOpenSite(member("owner"), "trevi-sede", sites)).toBe(true);
  });

  test("raggruppamento per azienda, nell'ordine delle aziende e senza aziende vuote", () => {
    expect(groupSitesByCompany(companies, sites).map((g) => [g.company.id, g.sites.length])).toEqual([
      ["alder", 2],
      ["riposati-sas", 1],
      ["riposati-srl", 1],
      ["trevi", 4],
    ]);
    expect(groupSitesByCompany(companies, visibleSites(member("marco"), sites)).map((g) => [g.company.id, g.sites.map((s) => s.name)])).toEqual([
      ["alder", ["Cucina"]],
      ["trevi", ["Al Manthia"]],
    ]);
  });

  test("prezzi visibili solo nelle aziende in cui l'amministratore li ha attivati", () => {
    expect(pricesVisibleInSite(member("marco"), site("alder-cucina"))).toBe(false);
    expect(pricesVisibleInSite(member("marco"), site("trevi-manthia"))).toBe(true);
    expect(pricesVisibleInSite(member("giulia"), site("alder-bar"))).toBe(false);
    expect(pricesVisibleInSite(member("owner"), site("alder-bar"))).toBe(true);
  });
});
