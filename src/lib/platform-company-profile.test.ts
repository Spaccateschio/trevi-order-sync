import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { companyProfileFilter, companyProfileGroup, companyProfileSearch, matchesCompanyProfile } from "./platform-company-profile";

describe("admin company groups", () => {
  const buys = { canBuy: true, canSell: false };
  const sells = { canBuy: false, canSell: true };
  const both = { canBuy: true, canSell: true };
  test("each company falls in exactly one group", () => {
    assert.equal(companyProfileGroup(buys), "compro");
    assert.equal(companyProfileGroup(sells), "vendo");
    assert.equal(companyProfileGroup(both), "compro-vendo");
  });
  test("a company that buys and sells is not listed under Compro or Vendo alone", () => {
    assert.equal(matchesCompanyProfile(both, "compro"), false);
    assert.equal(matchesCompanyProfile(both, "vendo"), false);
    assert.equal(matchesCompanyProfile(both, "compro-vendo"), true);
    assert.equal(matchesCompanyProfile(both, "tutte"), true);
  });
  test("unknown filter falls back to all and stays out of the URL", () => {
    assert.equal(companyProfileFilter("altro"), "tutte");
    assert.deepEqual(companyProfileSearch("altro"), {});
    assert.deepEqual(companyProfileSearch("vendo"), { tipo: "vendo" });
  });
});
