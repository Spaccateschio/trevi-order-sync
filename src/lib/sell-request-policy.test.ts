import { test } from "node:test";
import assert from "node:assert/strict";
import { SELL_REQUEST_EMAILS_ENABLED, canDisableCompanyProfile } from "./sell-request-policy";

test("nessuna email reale durante il collaudo", () => {
  assert.equal(SELL_REQUEST_EMAILS_ENABLED, false);
});
test("3 EMME solo Compro non può spegnere l'ultimo profilo", () => {
  assert.equal(canDisableCompanyProfile(true, false, "buys"), false);
});
test("Compro può essere spento quando Vendo è attivo", () => {
  assert.equal(canDisableCompanyProfile(true, true, "buys"), true);
});
test("Vendo non può essere spento se Compro è spento", () => {
  assert.equal(canDisableCompanyProfile(false, true, "sells"), false);
});
import { profileDisableProblem } from "./sell-request-policy";
test("disattivazione: senza motivazione non parte", () => {
  assert.equal(profileDisableProblem({ reasonCode: "", reasonText: "", password: "x" }), "Scegli una motivazione.");
});
test("disattivazione: senza password non parte", () => {
  assert.equal(profileDisableProblem({ reasonCode: "non_serve", reasonText: "", password: "" }), "Inserisci la password.");
});
test("disattivazione: «Altro» richiede il motivo scritto", () => {
  assert.notEqual(profileDisableProblem({ reasonCode: "altro", reasonText: "  no ", password: "x" }), null);
  assert.equal(profileDisableProblem({ reasonCode: "altro", reasonText: "Cambio sede legale", password: "x" }), null);
});
test("disattivazione: motivazione dall'elenco e password bastano", () => {
  assert.equal(profileDisableProblem({ reasonCode: "sospensione_temporanea", reasonText: "", password: "x" }), null);
});
