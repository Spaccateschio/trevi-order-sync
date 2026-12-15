import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { headerAttentionClass } from "./header-attention";

describe("movimento degli avvisi in testata", () => {
  it("notifiche e carrello vuoti rimangono fermi", () => {
    assert.equal(headerAttentionClass(0), undefined);
  });
  it("notifiche presenti e prodotti nel carrello usano lo stesso movimento", () => {
    assert.equal(headerAttentionClass(1), "header-bell-motion");
    assert.equal(headerAttentionClass(12), headerAttentionClass(1));
  });
});