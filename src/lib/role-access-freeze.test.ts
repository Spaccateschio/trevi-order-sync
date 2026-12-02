import { describe, expect, it } from "vitest";

import type { AppRole, Identity } from "@/hooks/use-identity";
import { NAV_ITEMS, authorizedNavItems } from "./navigation";

/**
 * Fotografia degli accessi prima dei nuovi ruoli (Fase 1 «Collaboratori»).
 * Se un test fallisce, un ruolo esistente ha guadagnato o perso una pagina.
 */
function identity(roles: AppRole[], buys: boolean, sells: boolean): Identity {
  return {
    userId: "u", email: null, profile: null, relations: [],
    memberships: [{ memberId: "m", companyId: "c", companyName: "Prova", capabilities: { buys, sells }, roles }],
  };
}
const keys = (roles: AppRole[], buys: boolean, sells: boolean) => authorizedNavItems(identity(roles, buys, sells)).map((i) => i.key);

const BUY = ["acquisti", "acquisti.lista-spesa", "acquisti.ordini", "acquisti.ricezione", "acquisti.inventario", "acquisti.fabbisogno", "acquisti.fornitori", "acquisti.prodotti", "acquisti.catalogo", "acquisti.documenti-saldo", "acquisti.documenti-fatture"];
const SELL = ["vendite", "vendite.ordini-clienti", "vendite.clienti", "vendite.prodotti"];
const COMMON = ["panoramica", "b2b", "b2b.collegamenti", "impostazioni", "impostazioni.account", "impostazioni.personalizzazione"];
const ADMIN_ONLY = ["impostazioni.azienda", "impostazioni.magazzino"];
const sorted = (list: string[]) => [...list].sort();

describe("accessi dei ruoli esistenti: invariati", () => {
  it("l'amministratore di un'azienda che compra e vende vede ogni pagina", () => {
    expect(keys(["amministratore"], true, true)).toEqual(NAV_ITEMS.map((i) => i.key));
    expect(NAV_ITEMS).toHaveLength(26);
  });

  it("l'amministratore vede le stesse pagine di prima per ogni profilo aziendale", () => {
    expect(sorted(keys(["amministratore"], true, false))).toEqual(sorted([...COMMON, ...BUY, ...ADMIN_ONLY]));
    expect(sorted(keys(["amministratore"], false, true))).toEqual(
      sorted([...COMMON, ...SELL, ...ADMIN_ONLY, "vendite.preparazione", "vendite.consegne", "impostazioni.gestionale"]),
    );
  });

  it("l'operatore vede il lavoro operativo e Preparazione, non le impostazioni aziendali", () => {
    expect(sorted(keys(["operatore"], true, true))).toEqual(sorted([...COMMON, ...BUY, ...SELL, "vendite.preparazione"]));
    expect(sorted(keys(["operatore"], true, false))).toEqual(sorted([...COMMON, ...BUY]));
  });

  it("il trasportatore vede il lavoro operativo e Consegne, non Preparazione", () => {
    expect(sorted(keys(["trasportatore"], true, true))).toEqual(sorted([...COMMON, ...BUY, ...SELL, "vendite.consegne"]));
    expect(sorted(keys(["trasportatore"], false, true))).toEqual(sorted([...COMMON, ...SELL, "vendite.consegne"]));
  });

  it("più ruoli sommano le pagine", () => {
    expect(sorted(keys(["operatore", "trasportatore"], false, true))).toEqual(
      sorted([...COMMON, ...SELL, "vendite.preparazione", "vendite.consegne"]),
    );
  });

  it("le pagine riservate restano le stesse cinque", () => {
    expect(NAV_ITEMS.filter((i) => i.roles).map((i) => [i.key, i.roles])).toEqual([
      ["vendite.preparazione", ["amministratore", "operatore"]],
      ["vendite.consegne", ["amministratore", "trasportatore"]],
      ["impostazioni.azienda", ["amministratore"]],
      ["impostazioni.magazzino", ["amministratore"]],
      ["impostazioni.gestionale", ["amministratore"]],
    ]);
  });
});
