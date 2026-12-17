import { describe, expect, test } from "vitest";

import {
  applyAdminDecision,
  applyCustomerResponse,
  confirmedIds,
  createLinkRequest,
  needsCurrentAdmin,
  notificationText,
  refusalError,
  submitLabel,
  transitionEmails,
  validateResponse,
  type CompanyChoice,
} from "./company-link-requests";

const yes: CompanyChoice = { accepted: true, reason: "", note: "" };
const no = (reason: CompanyChoice["reason"], note = ""): CompanyChoice => ({ accepted: false, reason, note });
const TODAY = "2026-12-17";

/** Titolare nuovo: nessuna delle due aziende ha già un amministratore. */
const fresh = () =>
  createLinkRequest(" Titolare@Esempio.it ", "Trevi Fruit Srl", [
    { id: "a", name: "ALDER SRL", vat: "00000000001", currentAdminEmail: null },
    { id: "b", name: "RIPOSATI GIOVANNI SAS", vat: "00000000002", currentAdminEmail: null },
  ]);
/** Unione sotto un'email già esistente: le altre due aziende hanno il loro amministratore. */
const merge = () =>
  createLinkRequest("a@alder.it", "Trevi Fruit Srl", [
    { id: "a", name: "ALDER SRL", vat: "00000000001", currentAdminEmail: "A@alder.it" },
    { id: "b", name: "RIPOSATI GIOVANNI SAS", vat: "00000000002", currentAdminEmail: "r1@riposati.it" },
    { id: "c", name: "RIPOSATI GIOVANNI SRL", vat: "00000000003", currentAdminEmail: "r2@riposati.it" },
  ]);

describe("stati per azienda", () => {
  test("una richiesta nuova è tutta in attesa e nessuna azienda risulta collegata", () => {
    const request = fresh();
    expect(request.ownerEmail).toBe("titolare@esempio.it");
    expect(request.companies.map((c) => c.status)).toEqual(["in_attesa", "in_attesa"]);
    expect(confirmedIds(request)).toEqual([]);
  });

  test("le aziende con la spunta sono confermate, le altre rifiutate con il motivo", () => {
    const request = applyCustomerResponse(fresh(), { a: yes, b: no("non_mia", " sono un altro gruppo ") }, " grazie ", TODAY);
    expect(request.companies.map((c) => c.status)).toEqual(["confermata", "rifiutata"]);
    expect(request.companies[1]!.refusal).toEqual({ reason: "non_mia", note: "sono un altro gruppo" });
    expect(request.message).toBe("grazie");
    expect(confirmedIds(request)).toEqual(["a"]);
  });
});

describe("motivo obbligatorio", () => {
  test("senza motivo la risposta non è valida e non cambia nulla", () => {
    const request = fresh();
    const choices = { a: yes, b: no("") };
    expect(validateResponse(request, choices)).toEqual({ b: "Scegli il motivo" });
    expect(applyCustomerResponse(request, choices, "", TODAY)).toBe(request);
  });

  test("con «Altro» serve la nota; con gli altri motivi è facoltativa", () => {
    expect(refusalError({ reason: "altro", note: "  " })).toBe("Con «Altro» scrivi una nota");
    expect(refusalError({ reason: "altro", note: "chiusa" })).toBeNull();
    expect(refusalError({ reason: "email_sbagliata", note: "" })).toBeNull();
  });
});

describe("pulsante di conferma", () => {
  test("conta le aziende spuntate e diventa «Rifiuta tutte» senza spunte", () => {
    const request = fresh();
    expect(submitLabel(request, {})).toBe("Conferma 2 aziende");
    expect(submitLabel(request, { a: yes, b: no("non_mia") })).toBe("Conferma 1 azienda");
    expect(submitLabel(request, { a: no("non_mia"), b: no("non_mia") })).toBe("Rifiuta tutte");
  });

  test("«Rifiuta tutte» chiede comunque un motivo per ogni azienda", () => {
    expect(validateResponse(fresh(), { a: no("non_mia"), b: no("") })).toEqual({ b: "Scegli il motivo" });
  });
});

describe("aziende con un amministratore attuale", () => {
  test("la nuova email non le conferma da sola: restano in attesa dell'amministratore", () => {
    const request = merge();
    expect(request.companies.map((c) => needsCurrentAdmin(c, request.ownerEmail))).toEqual([false, true, true]);
    expect(submitLabel(request, {})).toBe("Conferma 1 azienda");
    const answered = applyCustomerResponse(request, { a: yes, b: yes, c: yes }, "", TODAY);
    expect(answered.companies.map((c) => c.status)).toEqual(["confermata", "in_attesa_amministratore", "in_attesa_amministratore"]);
    expect(confirmedIds(answered)).toEqual(["a"]);
  });

  test("l'amministratore attuale approva, oppure rifiuta solo con un motivo", () => {
    const answered = applyCustomerResponse(merge(), { a: yes }, "", TODAY);
    const approved = applyAdminDecision(answered, "b", { approve: true, reason: "", note: "" }, "2026-12-18");
    expect(approved.companies[1]).toMatchObject({ status: "confermata", decidedBy: "amministratore", decidedOn: "2026-12-18" });
    expect(applyAdminDecision(approved, "c", { approve: false, reason: "", note: "" }, TODAY)).toBe(approved);
    const refused = applyAdminDecision(approved, "c", { approve: false, reason: "fornitore_sconosciuto", note: "" }, TODAY);
    expect(refused.companies[2]!.status).toBe("rifiutata");
    expect(transitionEmails(refused)).toEqual([{ email: "r1@riposati.it", companyId: "b", companyName: "RIPOSATI GIOVANNI SAS", confirmedOn: "2026-12-18" }]);
  });

  test("l'amministratore non decide un'azienda che non è sua da approvare", () => {
    const request = merge();
    expect(applyAdminDecision(request, "a", { approve: false, reason: "non_mia", note: "" }, TODAY).companies[0]!.status).toBe("in_attesa");
  });
});

describe("testo delle notifiche al fornitore", () => {
  test("confermata, rifiutata con motivo e nota, in attesa dell'amministratore", () => {
    const answered = applyCustomerResponse(fresh(), { a: yes, b: no("non_mia", "sono un altro gruppo") }, "", TODAY);
    expect(answered.companies.map(notificationText)).toEqual([
      "ALDER SRL: confermata",
      'RIPOSATI GIOVANNI SAS: rifiutata — Non è la mia azienda: "sono un altro gruppo"',
    ]);
    const waiting = applyCustomerResponse(merge(), { a: yes }, "", TODAY);
    expect(notificationText(waiting.companies[1]!)).toBe("RIPOSATI GIOVANNI SAS: in attesa dell'amministratore attuale (r1@riposati.it)");
    expect(notificationText(applyCustomerResponse(fresh(), { a: no("email_sbagliata"), b: yes }, "", TODAY).companies[0]!)).toBe(
      "ALDER SRL: rifiutata — L'email è sbagliata",
    );
  });
});
