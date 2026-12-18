import { describe, expect, it } from "vitest";

import { scopeCompanyColor, sortScopeCompanies, selectedAdminScopeCompany, canUseAllScope, isAllScope, markOpenedFromAll, openedFromAll, rememberScope, rememberedAllScope, entersAllScope, markCompanyChosen } from "./company-scope";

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

  it("chi amministra più aziende entra su «Tutte le aziende» finché non sceglie un'azienda nella sessione", () => {
    const store = memoryStore();
    const two = [admin("a"), admin("b")];
    expect(entersAllScope("u1", two, store)).toBe(true);
    expect(entersAllScope("u1", [admin("a")], store)).toBe(false);
    expect(entersAllScope("u1", [admin("a"), operator("b")], store)).toBe(false);
    markCompanyChosen("u1", true, store);
    expect(entersAllScope("u1", two, store)).toBe(false);
    expect(entersAllScope("u2", two, store)).toBe(true);
    markCompanyChosen("u1", false, store);
    expect(entersAllScope("u1", two, store)).toBe(true);
  });

  it("colori per azienda: stesso ordine per nome ovunque", () => {
    expect(sortScopeCompanies(["Zeta", "alfa", "Beta"], (name) => name)).toEqual(["alfa", "Beta", "Zeta"]);
    expect(scopeCompanyColor(0)).toBe(scopeCompanyColor(5));
    expect(scopeCompanyColor(0)).not.toBe(scopeCompanyColor(1));
  });

  it("nome e colore seguono solo un'azienda amministrata, nello stesso ordine del grafico", () => {
    const zeta = { companyId: "z", companyName: "Zeta", roles: ["amministratore"] };
    const alfa = { companyId: "a", companyName: "alfa", roles: ["amministratore"] };
    const beta = { companyId: "b", companyName: "Beta", roles: ["amministratore"] };
    const outsider = { companyId: "o", companyName: "Altro", roles: ["operatore"] };
    const memberships = [zeta, alfa, beta, outsider];
    expect(selectedAdminScopeCompany(memberships, null)).toBeNull();
    expect(selectedAdminScopeCompany(memberships, "mancante")).toBeNull();
    expect(selectedAdminScopeCompany(memberships, "o")).toBeNull();
    expect(selectedAdminScopeCompany(memberships, "b")).toEqual({ company: beta, color: scopeCompanyColor(1) });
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

describe("destinazione dentro l'azienda", () => {
  it("nessuna scelta = tutte; la scelta vale per utente e azienda", async () => {
    const { rememberDestination, rememberedDestination } = await import("./company-scope");
    const store = memoryStore();
    expect(rememberedDestination("u1", "c1", ["d1", "d2"], store)).toBeNull();
    rememberDestination("u1", "c1", "d2", store);
    expect(rememberedDestination("u1", "c1", ["d1", "d2"], store)).toBe("d2");
    expect(rememberedDestination("u1", "c2", ["d1", "d2"], store)).toBeNull();
    expect(rememberedDestination("u2", "c1", ["d1", "d2"], store)).toBeNull();
    rememberDestination("u1", "c1", null, store);
    expect(rememberedDestination("u1", "c1", ["d1", "d2"], store)).toBeNull();
  });
  it("una destinazione che non esiste più torna a tutte", async () => {
    const { rememberDestination, rememberedDestination } = await import("./company-scope");
    const store = memoryStore();
    rememberDestination("u1", "c1", "d9", store);
    expect(rememberedDestination("u1", "c1", ["d1", "d2"], store)).toBeNull();
  });
  it("il secondo livello compare solo con almeno due destinazioni", async () => {
    const { canChooseDestination } = await import("./company-scope");
    expect(canChooseDestination([])).toBe(false);
    expect(canChooseDestination(["d1"])).toBe(false);
    expect(canChooseDestination(["d1", "d2"])).toBe(true);
  });
});
