import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { inventoryCompactBar, inventoryHeaderSpacer } from "./inventory-scroll";

describe("Stable inventory scroll threshold", () => {
  it("compacts only after the marker passes the entry margin", () => {
    assert.equal(inventoryCompactBar(false, 168, 200, 56), false);
    assert.equal(inventoryCompactBar(false, 169, 200, 56), true);
  });
  it("does not oscillate when scrolling back around the entry threshold", () => {
    let compact = true;
    for (const y of [169, 167, 170, 165, 168]) compact = inventoryCompactBar(compact, y, 200, 56);
    assert.equal(compact, true);
  });
  it("expands at the separate exit threshold", () => {
    assert.equal(inventoryCompactBar(true, 149, 200, 56), true);
    assert.equal(inventoryCompactBar(true, 148, 200, 56), false);
  });
  it("desktop uses the same margins without the mobile inset", () => {
    assert.equal(inventoryCompactBar(false, 225, 200, 0), true);
    assert.equal(inventoryCompactBar(true, 204, 200, 0), false);
  });
  it("with known heights compacts only once the expanded header has scrolled away", () => {
    // marker 200, inset 56, header 180 px esteso e 48 px compatto
    assert.equal(inventoryCompactBar(false, 324, 200, 56, 180, 48), false);
    assert.equal(inventoryCompactBar(false, 325, 200, 56, 180, 48), true);
  });
  it("with known heights expands before the spacer would show, with a gap that prevents flicker", () => {
    assert.equal(inventoryCompactBar(true, 277, 200, 56, 180, 48), true);
    assert.equal(inventoryCompactBar(true, 276, 200, 56, 180, 48), false);
    let compact = false;
    for (const y of [330, 300, 290, 320, 280]) compact = inventoryCompactBar(compact, y, 200, 56, 180, 48);
    assert.equal(compact, true);
  });
  it("the spacer keeps the page height unchanged while compact", () => {
    assert.equal(inventoryHeaderSpacer(false, 180, 180), 0);
    assert.equal(inventoryHeaderSpacer(true, 180, 48), 132);
    assert.equal(48 + inventoryHeaderSpacer(true, 180, 48), 180);
    // Dettagli aperti dall'utente oltre l'altezza estesa: mai spazio negativo.
    assert.equal(inventoryHeaderSpacer(true, 180, 220), 0);
  });
});
