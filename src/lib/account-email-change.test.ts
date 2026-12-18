import { describe, expect, it } from "vitest";

import {
  ACCOUNT_EMAIL_CHANGE_EMAILS_ENABLED,
  emailChangeConfirmUrl,
  emailChangeInputProblem,
  emailChangeRejectUrl,
  maskEmail,
  parseEmailChangeLink,
  pendingEmailChangeLabel,
} from "./account-email-change";

const ID = "3f2a1b4c-5d6e-4f80-91a2-b3c4d5e6f708";
const TOKEN = "a".repeat(64);

describe("cambio email di accesso", () => {
  it("l'invio resta spento finché il collaudo non è approvato", () => {
    expect(ACCOUNT_EMAIL_CHANGE_EMAILS_ENABLED).toBe(false);
  });

  it("maschera le email per registro e pagine pubbliche", () => {
    expect(maskEmail("nuova@dominio.it")).toBe("n•••@dominio.it");
    expect(maskEmail("senza-chiocciola")).toBe("•••");
  });

  it("rifiuta email vuota, non valida, uguale a quella attuale e password mancante", () => {
    const base = { currentEmail: "Vecchia@Dominio.it", password: "segreta" };
    expect(emailChangeInputProblem({ ...base, newEmail: " " })).toBe("Scrivi la nuova email");
    expect(emailChangeInputProblem({ ...base, newEmail: "senza-chiocciola" })).toBe("La nuova email non è valida");
    expect(emailChangeInputProblem({ ...base, newEmail: " vecchia@dominio.IT " })).toBe("È già la tua email di accesso");
    expect(emailChangeInputProblem({ ...base, newEmail: "nuova@dominio.it", password: "" })).toBe("Scrivi la password attuale");
    expect(emailChangeInputProblem({ ...base, newEmail: "nuova@dominio.it" })).toBeNull();
  });

  it("dice quale conferma manca: l'email cambia solo con entrambe", () => {
    expect(pendingEmailChangeLabel({ oldConfirmed: false, newConfirmed: false })).toBe("In attesa di conferma dalla vecchia email e dalla nuova");
    expect(pendingEmailChangeLabel({ oldConfirmed: true, newConfirmed: false })).toBe("In attesa di conferma dalla nuova email");
    expect(pendingEmailChangeLabel({ oldConfirmed: false, newConfirmed: true })).toBe("In attesa di conferma dalla vecchia email");
  });

  it("costruisce i link solo dall'origine pubblica e con codici validi", () => {
    expect(emailChangeConfirmUrl(ID, TOKEN)).toBe(`https://suitefficio.com/cambio-email/conferma?r=${ID}&t=${TOKEN}`);
    expect(emailChangeRejectUrl(ID, TOKEN)).toBe(`https://suitefficio.com/cambio-email/rifiuta?r=${ID}&t=${TOKEN}`);
    expect(() => emailChangeConfirmUrl("non-un-id", TOKEN)).toThrow();
    expect(() => emailChangeRejectUrl(ID, "corto")).toThrow();
  });

  it("una risposta sconosciuta del link non diventa mai aperta", () => {
    expect(parseEmailChangeLink(null).status).toBe("non_valido");
    expect(parseEmailChangeLink({ status: "qualcosa" }).status).toBe("non_valido");
    expect(parseEmailChangeLink({ status: "aperta", side: "nuova", oldEmail: "v•••@a.it", newEmail: "n•••@b.it" })).toMatchObject({ status: "aperta", side: "nuova" });
  });
});
