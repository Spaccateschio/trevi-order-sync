import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { isPathAllowedForProfile, NAV_ITEMS } from "./navigation";

const soloCompra = { buys: true, sells: false };
const soloVende = { buys: false, sells: true };
const entrambi = { buys: true, sells: true };

describe("pagine per profilo aziendale", () => {
  test("documenti e saldo del cliente è accessibile a chi compra senza vendere", () => {
    assert.equal(isPathAllowedForProfile("/acquisti/documenti-saldo", soloCompra), true);
    const item = NAV_ITEMS.find((entry) => entry.key === "acquisti.documenti-saldo");
    assert.ok(item);
    assert.equal(item.capability, "buys");
    assert.equal(item.menu, false);
    assert.equal(item.dashboard, null);
    assert.equal(item.to, "/acquisti/documenti-saldo");
    const nuova = NAV_ITEMS.find((entry) => entry.key === "acquisti.documenti-fatture");
    assert.ok(nuova);
    assert.equal(nuova.menu, true);
    assert.equal(nuova.dashboard, "acquisti");
  });
  test("chi non vende non apre Vendite, Preparazione, Consegne e Danea", () => {
    for (const p of ["/vendite", "/vendite/clienti", "/vendite/ordini-clienti", "/vendite/prodotti", "/operativo", "/consegne", "/danea", "/tramogge"]) {
      assert.equal(isPathAllowedForProfile(p, soloCompra), false);
    }
  });
  test("chi non compra non apre Acquisti", () => {
    for (const p of ["/acquisti", "/acquisti/lista-spesa", "/acquisti/catalogo/x/y"]) {
      assert.equal(isPathAllowedForProfile(p, soloVende), false);
    }
  });
  test("chi compra e vende apre tutto", () => {
    for (const p of ["/vendite/clienti", "/danea", "/tramogge", "/acquisti/ordini", "/consegne"]) {
      assert.equal(isPathAllowedForProfile(p, entrambi), true);
    }
  });
  test("pagine comuni sempre aperte", () => {
    for (const p of ["/dashboard", "/collegamenti", "/amministrazione", "/account"]) {
      assert.equal(isPathAllowedForProfile(p, soloCompra), true);
      assert.equal(isPathAllowedForProfile(p, soloVende), true);
    }
  });
});
