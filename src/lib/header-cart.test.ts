import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { draftProductCount, headerCartCount } from "./header-cart";

describe("carrello in alto", () => {
  it("conta le bozze con quantità maggiore di zero, senza contare due volte le righe già salvate", () => {
    const draft = { edits: { a: "3", b: "", c: "0", d: "2,5" }, catalogValues: { "own:1": { raw: "4" }, "own:2": { raw: "" }, "own:3": { raw: "1" } }, catalogNotBuying: ["own:3"] };
    assert.equal(draftProductCount(draft, new Set(["d"])), 2);
  });
  it("una bozza illeggibile vale zero", () => {
    assert.equal(draftProductCount(null, new Set()), 0);
    assert.equal(draftProductCount("x", new Set()), 0);
  });
  it("somma i prodotti salvati da ordinare e le bozze", () => {
    assert.equal(headerCartCount(3, 2), 5);
    assert.equal(headerCartCount(null, 0), 0);
  });
});
