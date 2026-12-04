import { describe, expect, it } from "vitest";
import { ALL_VISIBLE, menuDisplayFields, newerDisplayChoice, resolveDisplayPrefs } from "./card-display";

describe("visualizza dati", () => {
  it("le righe partono essenziali: fornitore in alto, prezzo, quantità e U.M.", () => {
    const row = resolveDisplayPrefs("row", null);
    expect(row.suppliers && row.price && row.toBuy && row.purchaseUnit).toBe(true);
    for (const field of ["photo", "code", "category", "lastCount", "suggested", "quick", "lockDate", "status", "splits", "assignStatus"] as const) {
      expect(row[field]).toBe(false);
    }
  });
  it("le card partono complete e le scelte salvate valgono solo per la propria vista", () => {
    expect(resolveDisplayPrefs("card", null)).toEqual(ALL_VISIBLE);
    expect(resolveDisplayPrefs("row", { photo: true, price: false, altro: "x" })).toMatchObject({ photo: true, price: false, code: false });
    expect(resolveDisplayPrefs("card", { photo: "no" }).photo).toBe(true);
  });
  it("il menu delle righe non offre quantità e U.M., che restano sempre visibili", () => {
    const fields = menuDisplayFields("row").map(([field]) => field);
    expect(fields).not.toContain("toBuy");
    expect(fields).not.toContain("purchaseUnit");
    expect(fields).toContain("price");
  });
  it("vince la scelta più recente tra telefono e account", () => {
    const local = { visibility: { quick: false }, at: 200 };
    expect(newerDisplayChoice(local, { visibility: { quick: true }, at: 100 })).toEqual({ quick: false });
    expect(newerDisplayChoice(local, { visibility: { quick: true }, at: 300 })).toEqual({ quick: true });
    expect(newerDisplayChoice({ visibility: null, at: 0 }, { visibility: { quick: true } })).toEqual({ quick: true });
    expect(newerDisplayChoice(local, null)).toEqual({ quick: false });
  });
});

describe("menu «cosa vedere»: solo voci che hanno effetto", () => {
  const names = (view: "card" | "row", listCards: boolean, readOnlyCards: boolean) =>
    menuDisplayFields(view, { listCards, readOnlyCards }).map(([field]) => field);

  it("prodotti non ancora in Lista: niente voci che riguardano solo le righe di Lista", () => {
    for (const view of ["card", "row"] as const) {
      const fields = names(view, false, false);
      for (const hidden of ["suggested", "lockDate", "status", "splits", "assignStatus", "toBuy"]) expect(fields).not.toContain(hidden);
      for (const kept of ["photo", "code", "category", "lastCount", "quick", "suppliers", "price"]) expect(fields).toContain(kept);
    }
  });

  it("prodotti in Lista: tornano le voci di Lista; «Da acquistare» solo dove non è il campo da compilare", () => {
    expect(names("card", true, false)).toEqual(expect.arrayContaining(["suggested", "lockDate", "status", "splits", "assignStatus"]));
    expect(names("card", true, false)).not.toContain("toBuy");
    expect(names("card", true, true)).toContain("toBuy");
    expect(names("row", true, true)).not.toContain("toBuy");
  });
});
