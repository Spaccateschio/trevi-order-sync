import { describe, expect, it } from "vitest";
import { cancellationOutcome, previewActivation, previewCancellation, trialAvailable, type ActivationFacts } from "./subscription-onboarding";
const ready: ActivationFacts = { emailConfirmed: true, fiscalComplete: true, termsAccepted: true, signedConfirmation: true, stripeState: "trialing", platformBlocked: false, trialAlreadyUsed: false };
describe("attivazione Vendo in anteprima", () => {
  it("attiva dalla conferma firmata dell'abbonamento in prova", () => expect(previewActivation(ready, true)).toBe("active"));
  it("il browser senza conferma firmata non attiva", () => expect(previewActivation({ ...ready, signedConfirmation: false }, true)).toBe("waiting_stripe"));
  it("con interruttore spento richiede approvazione", () => expect(previewActivation(ready, false)).toBe("waiting_approval"));
  it("sospensione o revoca prevalgono sull'abbonamento", () => expect(previewActivation({ ...ready, platformBlocked: true }, true)).toBe("platform_blocked"));
  it("email non confermata impedisce attivazione", () => expect(previewActivation({ ...ready, emailConfirmed: false }, true)).toBe("incomplete"));
  it("partita IVA e dati fiscali obbligatori", () => expect(previewActivation({ ...ready, fiscalComplete: false }, true)).toBe("incomplete"));
  it("testi accettati obbligatori", () => expect(previewActivation({ ...ready, termsAccepted: false }, true)).toBe("incomplete"));
  it("una sola prova per partita IVA anche con prefisso IT", () => {
    expect(trialAvailable("IT12345678901", ["12345678901"])).toBe(false);
    expect(trialAvailable("12345678902", ["12345678901"])).toBe(true);
    expect(previewActivation({ ...ready, trialAlreadyUsed: true }, true)).toBe("trial_used");
  });
  it("chi ha usato la prova può attivarsi pagando subito senza una seconda prova", () => {
    expect(previewActivation({ ...ready, trialAlreadyUsed: true, stripeState: "active" }, true)).toBe("active");
    expect(previewActivation({ ...ready, trialAlreadyUsed: true, stripeState: "active", signedConfirmation: false }, true)).toBe("waiting_stripe");
  });
  it("un ritorno dopo mesi non riabilita la prova della stessa partita IVA", () => {
    expect(trialAvailable("12345678901", ["12345678901"])).toBe(false);
    expect(previewActivation({ ...ready, trialAlreadyUsed: true, stripeState: "active" }, true)).toBe("active");
  });
});
describe("annullamento e rimborso", () => {
  const paid = "2026-12-05T09:00:00Z";
  it("in prova si annulla senza addebito", () => expect(cancellationOutcome(true, null, 2, new Date(paid))).toBe("trial_no_charge"));
  it("entro 2 giorni dall'ultimo pagamento spetta rimborso", () => {
    expect(cancellationOutcome(false, paid, 2, new Date("2026-12-07T09:00:00Z"))).toBe("refund_eligible");
    expect(cancellationOutcome(false, paid, 2, new Date("2026-12-07T09:00:01Z"))).toBe("end_of_period");
  });
  it("giorni di rimborso modificabili", () => expect(cancellationOutcome(false, paid, 3, new Date("2026-12-08T09:00:00Z"))).toBe("refund_eligible"));
  it("data assente o futura non concede rimborso", () => {
    expect(cancellationOutcome(false, null, 2, new Date(paid))).toBe("unavailable");
    expect(cancellationOutcome(false, paid, 2, new Date("2026-12-04"))).toBe("unavailable");
  });
  it("esempio: entro 2 giorni il primo pagamento è rimborsato automaticamente e l'accesso termina", () => {
    expect(previewCancellation(cancellationOutcome(false, paid, 2, new Date("2026-12-06")), 1)).toBe("refunded");
  });
  it("esempio: dal secondo pagamento il rimborso aspetta la decisione della piattaforma", () => {
    expect(previewCancellation("refund_eligible", 2)).toBe("refund_eligible");
    expect(previewCancellation("refund_eligible", 3)).toBe("refund_eligible");
  });
  it("oltre 2 giorni nessun rimborso automatico neanche al primo pagamento", () => {
    expect(previewCancellation(cancellationOutcome(false, paid, 2, new Date("2026-12-08")), 1)).toBe("end_of_period");
  });
});