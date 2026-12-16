import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { COMPANY_SETTINGS_SECTIONS, companySettingsSearch, companySettingsSection } from "./company-settings-section";
describe("company settings section navigation", () => {
  test("Azienda without a section opens general data", () => {
    assert.equal(companySettingsSection(undefined), "generali");
    assert.deepEqual(companySettingsSearch("generali"), {});
  });
  test("Magazzino / Zone opens the warehouse tab", () => {
    assert.equal(companySettingsSection("magazzino"), "magazzino");
    assert.deepEqual(companySettingsSearch("magazzino"), { sezione: "magazzino" });
  });
  test("each existing tab can be restored from navigation or history", () => {
    for (const section of COMPANY_SETTINGS_SECTIONS) {
      assert.equal(companySettingsSection(companySettingsSearch(section).sezione), section);
    }
  });
  test("an unknown section does not leave the page without a selected tab", () => {
    assert.equal(companySettingsSection("unknown"), "generali");
    assert.deepEqual(companySettingsSearch(null), {});
  });
});
