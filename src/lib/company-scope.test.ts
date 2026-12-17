import { describe, expect, it } from "vitest";

import { scopeCompanyColor, sortScopeCompanies, canUseAllScope, isAllScope, markOpenedFromAll, openedFromAll, rememberScope, rememberedAllScope } from "./company-scope";

function memoryStore() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value), removeItem: (key: string) => void values.delete(key) };
}
const admin = (companyId: string) => ({ companyId, roles: ["amministratore"] });
const operator = (companyId: string) => ({ companyId, roles: ["operatore"] });

describe("ambito «Tutte le aziende»", () => {
  it("esiste solo per chi amministra almeno due aziende", () => {
    expect(canUseAllScope([admin("a"), admin("b")])).toBe(true);
    expect(canUseAllScope([admin("a")])).toBe(false);
    expect(canUseAllScope([admin("a"), operator("b")])).toBe(false);
    expect(canUseAllScope(null)).toBe(false);
  });

  it("un ambito non valido o non permesso torna alla singola azienda", () => {
    expect(isAllScope("tutte", [admin("a"), admin("b")])).toBe(true);
    expect(isAllScope("altro", [admin("a"), admin("b")])).toBe(false);
    expect(isAllScope("tutte", [admin("a"), operator("b")])).toBe(false);
  });

  it("ricorda la scelta per utente e la dimentica quando si apre un'azienda", () => {
    const store = memoryStore();
    const two = [admin("a"), admin("b")];
    rememberScope("u1", true, store);
    expect(rememberedAllScope("u1", two, store)).toBe(true);
    expect(rememberedAllScope("u2", two, store)).toBe(false);
    expect(rememberedAllScope("u1", [admin("a")], store)).toBe(false);
    rememberScope("u1", false, store);
    expect(rememberedAllScope("u1", two, store)).toBe(false);
  });

  it("colori per azienda: stesso ordine per nome ovunque", () => {
    expect(sortScopeCompanies(["Zeta", "alfa", "Beta"], (name) => name)).toEqual(["alfa", "Beta", "Zeta"]);
    expect(scopeCompanyColor(0)).toBe(scopeCompanyColor(5));
    expect(scopeCompanyColor(0)).not.toBe(scopeCompanyColor(1));
  });

  it("«Torna a Tutte le aziende» compare solo dopo aver aperto un'azienda dall'ambito «tutte»", () => {
    const store = memoryStore();
    const two = [admin("a"), admin("b")];
    expect(openedFromAll("u1", two, store)).toBe(false);
    markOpenedFromAll("u1", true, store);
    expect(openedFromAll("u1", two, store)).toBe(true);
    expect(openedFromAll("u1", [admin("a")], store)).toBe(false);
    markOpenedFromAll("u1", false, store);
    expect(openedFromAll("u1", two, store)).toBe(false);
  });
});
