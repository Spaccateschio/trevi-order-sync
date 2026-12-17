import { describe, expect, test } from "vitest";

import {
  OVERVIEW_COMPANIES as companies,
  OVERVIEW_DOCUMENTS as documents,
  OVERVIEW_MEMBERS,
  OVERVIEW_ORDERS as orders,
  OVERVIEW_PURCHASES,
  OVERVIEW_SITES as sites,
  canOpenSite,
  memberPlaceNames,
  memberPlaces,
  sitePlaceIds,
  siteViewOptions,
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
  overviewNav,
  overviewNavActive,
  overviewNavOpenCompany,
  sidebarOverviewNav,
  overviewSearch,
  parseOverviewSearch,
  resolveOverviewView,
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
    expect(visibleSites(member("giulia"), sites).map((s) => s.id)).toEqual(["trevi-manthia"]);
    expect(visibleSites(member("marco"), sites).map((s) => s.id)).toEqual(["alder-cucina", "trevi-manthia"]);
    expect(showsGroupDashboard(member("giulia"))).toBe(false);
  });

  test("un locale non assegnato non è apribile", () => {
    expect(canOpenSite(member("giulia"), "trevi-manthia", sites)).toBe(true);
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
    expect(pricesVisibleInSite(member("giulia"), site("trevi-manthia"))).toBe(false);
    expect(pricesVisibleInSite(member("owner"), site("alder-bar"))).toBe(true);
  });
});

describe("spazio del locale: viste e luoghi assegnati", () => {
  const places = [{ id: "bar", name: "Bar" }, { id: "rist", name: "Ristorante" }, { id: "frigo", name: "Frigo 1" }];

  test("l'amministratore sceglie fra tre viste, il collaboratore nessuna", () => {
    expect(siteViewOptions(member("owner"))).toEqual(["tutto", "locale", "luogo"]);
    expect(siteViewOptions(member("giulia"))).toEqual([]);
  });

  test("Giulia vede solo il Bar, Marco solo il Ristorante", () => {
    expect(memberPlaces(member("giulia"), "trevi-manthia", places).map((p) => p.name)).toEqual(["Bar"]);
    expect(memberPlaces(member("marco"), "trevi-manthia", places).map((p) => p.name)).toEqual(["Ristorante"]);
    expect(memberPlaceNames(member("marco"), "alder-cucina")).toBeNull();
    expect(memberPlaceNames(member("owner"), "trevi-manthia")).toBeNull();
  });

  test("il collaboratore non esce dai suoi luoghi, qualunque vista o luogo chieda", () => {
    expect(sitePlaceIds(member("giulia"), "trevi-manthia", places, "tutto", null)).toEqual(["bar"]);
    expect(sitePlaceIds(member("giulia"), "trevi-manthia", places, "luogo", "rist")).toEqual(["bar"]);
    expect(sitePlaceIds(member("marco"), "trevi-manthia", places, "locale", "frigo")).toEqual(["rist"]);
  });

  test("amministratore: tutto insieme senza limiti, per locale tutti i luoghi, per luogo uno solo", () => {
    expect(sitePlaceIds(member("owner"), "trevi-manthia", places, "tutto", null)).toBeNull();
    expect(sitePlaceIds(member("owner"), "trevi-manthia", places, "locale", null)).toEqual(["bar", "rist", "frigo"]);
    expect(sitePlaceIds(member("owner"), "trevi-manthia", places, "luogo", "frigo")).toEqual(["frigo"]);
    expect(sitePlaceIds(member("owner"), "trevi-manthia", places, "luogo", "non-esiste")).toEqual(["bar"]);
    expect(sitePlaceIds(member("owner"), "trevi-manthia", [], "luogo", null)).toEqual([]);
  });
});

describe("sottomenu della Panoramica e indirizzo", () => {
  const owner = OVERVIEW_MEMBERS.find((m) => m.admin)!;
  const giulia = OVERVIEW_MEMBERS.find((m) => m.id === "giulia")!;
  const marco = OVERVIEW_MEMBERS.find((m) => m.id === "marco")!;
  const view = (raw: Record<string, unknown>) => resolveOverviewView(parseOverviewSearch(raw), OVERVIEW_MEMBERS, companies, sites)!;

  test("l'amministratore vede «Tutte le aziende» e le quattro aziende con i loro locali", () => {
    const nav = overviewNav(owner, companies, sites)!;
    expect(nav.showAll).toBe(true);
    expect(nav.companyLinks).toBe(true);
    expect(nav.flat).toBe(false);
    expect(nav.groups.map((g) => [g.company.name, g.sites.map((s) => s.name)])).toEqual([
      ["ALDER SRL", ["Bar", "Cucina"]],
      ["RIPOSATI GIOVANNI SAS", ["Negozio"]],
      ["RIPOSATI GIOVANNI SRL", ["Ristorante"]],
      ["ALBERGO TREVI S.R.L.", ["Sede operativa", "Albergo Trevi", "Al Manthia", "Sala nuova"]],
    ]);
  });

  test("il collaboratore vede solo i locali assegnati, senza «Tutte le aziende»", () => {
    const nav = overviewNav(marco, companies, sites)!;
    expect(nav.showAll).toBe(false);
    expect(nav.companyLinks).toBe(false);
    expect(nav.groups.flatMap((g) => g.sites.map((s) => s.id))).toEqual(["alder-cucina", "trevi-manthia"]);
  });

  test("una sola azienda con un solo locale: nessun sottomenu", () => {
    const oneSite = { ...owner, id: "x", companyIds: ["riposati-sas"] };
    expect(overviewNav(oneSite, companies, sites)).toBeNull();
    expect(overviewNav(giulia, companies, sites)).toBeNull();
  });

  test("una sola azienda con tre locali: solo i locali, senza livello azienda né «Tutte le aziende»", () => {
    const threeSites = sites.filter((s) => s.companyId === "trevi").slice(0, 3);
    const nav = overviewNav({ ...owner, id: "x", companyIds: ["trevi"] }, companies, threeSites)!;
    expect(nav).toMatchObject({ flat: true, showAll: false, companyLinks: false });
    expect(nav.groups).toHaveLength(1);
    expect(nav.groups[0]!.sites).toHaveLength(3);
  });

  test("vista «Una sola azienda»: i quattro locali di ALBERGO TREVI e solo i suoi numeri", () => {
    const single = OVERVIEW_MEMBERS.find((m) => m.id === "una-azienda")!;
    const nav = overviewNav(single, companies, sites)!;
    expect(nav.flat).toBe(true);
    expect(nav.groups[0]!.sites.map((s) => s.name)).toEqual(["Sede operativa", "Albergo Trevi", "Al Manthia", "Sala nuova"]);
    expect(canOpenSite(single, "alder-bar", sites)).toBe(false);
    const other = view({ come: "una-azienda", azienda: "alder" });
    expect(other.scope).toEqual({ kind: "tutti" });
    expect(overviewSearch(single, { siteId: "trevi-sala" })).toEqual({ come: "una-azienda", locale: "trevi-sala" });
  });

  test("menu del fornitore: nessun sottomenu, per nessuna persona", () => {
    for (const member of OVERVIEW_MEMBERS) expect(sidebarOverviewNav(false, member, companies, sites)).toBeNull();
  });

  test("vista cliente: il sottomenu segue la regola di overviewNav", () => {
    for (const member of OVERVIEW_MEMBERS) expect(sidebarOverviewNav(true, member, companies, sites)).toEqual(overviewNav(member, companies, sites));
    expect(sidebarOverviewNav(true, owner, companies, sites)?.showAll).toBe(true);
    expect(sidebarOverviewNav(true, giulia, companies, sites)).toBeNull();
  });

  test("l'indirizzo decide vista e voce evidenziata", () => {
    expect(overviewNavActive(view({}))).toBe("tutti");
    const company = view({ azienda: "alder" });
    expect(company.scope).toEqual({ kind: "azienda", companyId: "alder" });
    expect(overviewNavActive(company)).toBe("azienda:alder");
    const site = view({ locale: "trevi-manthia" });
    expect(site.openSite?.name).toBe("Al Manthia");
    expect(overviewNavActive(site)).toBe("locale:trevi-manthia");
    expect(overviewNavOpenCompany(site, sites)).toBe("trevi");
    const filtered = view({ filtro: "alder-bar" });
    expect(filtered.scope).toEqual({ kind: "locale", siteId: "alder-bar" });
    expect(overviewNavActive(filtered)).toBeNull();
    expect(overviewNavOpenCompany(filtered, sites)).toBe("alder");
  });

  test("valori sconosciuti o locali non assegnati tornano alla vista generale", () => {
    expect(view({ azienda: "inesistente", come: 5 }).scope).toEqual({ kind: "tutti" });
    const other = view({ come: "marco", locale: "alder-bar", azienda: "alder" });
    expect(other.member.id).toBe("marco");
    expect(other.openSite).toBeNull();
    expect(other.scope).toEqual({ kind: "tutti" });
    expect(overviewNavActive(other)).toBeNull();
  });

  test("l'indirizzo costruito riporta alla stessa vista", () => {
    expect(overviewSearch(owner)).toEqual({});
    expect(overviewSearch(owner, { scope: { kind: "azienda", companyId: "trevi" } })).toEqual({ azienda: "trevi" });
    expect(overviewSearch(owner, { scope: { kind: "locale", siteId: "alder-bar" } })).toEqual({ filtro: "alder-bar" });
    expect(overviewSearch(marco, { siteId: "alder-cucina" })).toEqual({ come: "marco", locale: "alder-cucina" });
  });
});
