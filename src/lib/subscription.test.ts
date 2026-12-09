import { describe, expect, it } from "vitest";

import {
  billingProfileProblems, billingProfileText, canManageSubscription, countToInvoice, invoiceReminderState, formatPlanAmount, monthlyEquivalent, sellAccess, showsTrialNotice, trialEndFromApproval,
  type SubscriptionFacts, type SubscriptionRules,
} from "./subscription";

const now = new Date("2026-12-07T09:00:00Z");
const rules: SubscriptionRules = { trialDays: 20, graceDays: 7, noticeDays: 5, enforcement: true };
const base: SubscriptionFacts = { exempt: false, manuallySuspended: false, trialEndsAt: null, paidUntil: null, paymentFailedAt: null };

describe("abbonamento fornitori", () => {
  it("la prova dura 20 giorni dall'approvazione di Vendo", () => {
    expect(trialEndFromApproval("2026-12-01T10:00:00Z", 20)).toBe("2026-12-21T10:00:00.000Z");
  });

  it("la durata della prova è modificabile", () => {
    expect(trialEndFromApproval("2026-12-01T10:00:00Z", 30)).toBe("2026-12-31T10:00:00.000Z");
  });

  it("un'azienda esente non è mai bloccata, nemmeno senza abbonamento o sospesa a mano", () => {
    expect(sellAccess({ ...base, exempt: true, manuallySuspended: true }, rules, now)).toEqual({ state: "esente", blocked: false, daysLeft: null });
  });

  it("in prova: nessun blocco e giorni rimasti", () => {
    expect(sellAccess({ ...base, trialEndsAt: "2026-12-19T09:00:00Z" }, rules, now)).toEqual({ state: "in_prova", blocked: false, daysLeft: 12 });
  });

  it("prova finita senza abbonamento: scaduta e nuovi ordini fermati", () => {
    expect(sellAccess({ ...base, trialEndsAt: "2026-12-06T09:00:00Z" }, rules, now)).toEqual({ state: "scaduta", blocked: true, daysLeft: null });
  });

  it("con l'interruttore generale spento nessuno viene bloccato", () => {
    const off = { ...rules, enforcement: false };
    expect(sellAccess({ ...base, trialEndsAt: "2026-12-06T09:00:00Z" }, off, now).blocked).toBe(false);
    expect(sellAccess({ ...base, manuallySuspended: true }, off, now).blocked).toBe(false);
  });

  it("abbonamento pagato: attiva", () => {
    expect(sellAccess({ ...base, trialEndsAt: "2026-11-01T09:00:00Z", paidUntil: "2027-01-07T09:00:00Z" }, rules, now).state).toBe("attiva");
  });

  it("pagamento fallito: nessun blocco durante la tolleranza, blocco dopo", () => {
    expect(sellAccess({ ...base, paidUntil: "2027-01-07T09:00:00Z", paymentFailedAt: "2026-12-05T09:00:00Z" }, rules, now))
      .toEqual({ state: "pagamento_fallito", blocked: false, daysLeft: 5 });
    expect(sellAccess({ ...base, paymentFailedAt: "2026-11-20T09:00:00Z" }, rules, now))
      .toEqual({ state: "pagamento_fallito", blocked: true, daysLeft: 0 });
  });

  it("avviso in Home solo negli ultimi giorni di prova", () => {
    expect(showsTrialNotice(sellAccess({ ...base, trialEndsAt: "2026-12-19T09:00:00Z" }, rules, now), rules)).toBe(false);
    expect(showsTrialNotice(sellAccess({ ...base, trialEndsAt: "2026-12-10T09:00:00Z" }, rules, now), rules)).toBe(true);
    expect(showsTrialNotice(sellAccess({ ...base, exempt: true }, rules, now), rules)).toBe(false);
  });

  it("un piano senza importo non mostra cifre inventate", () => {
    expect(formatPlanAmount(null, "EUR", "mensile")).toBe("Importo da definire");
  });

  it("annuale con un solo addebito all'anno: equivalente mensile solo informativo", () => {
    expect(formatPlanAmount(239.88, "EUR", "annuale")).toBe("239,88\u00a0€ all'anno");
    expect(monthlyEquivalent(239.88, "annuale")).toBe(19.99);
    expect(monthlyEquivalent(26, "mensile")).toBeNull();
  });

  it("dati fiscali obbligatori prima del pagamento: basta SDI oppure PEC", () => {
    const ok = { legalName: "Esempio Srl", vatNumber: "12345678901", taxCode: "12345678901", address: "Via Roma 1, Roma", sdiCode: "ABC1234", pec: "" };
    expect(billingProfileProblems(ok)).toEqual([]);
    expect(billingProfileProblems({ ...ok, sdiCode: "", pec: "esempio@pec.it" })).toEqual([]);
    expect(billingProfileProblems({ ...ok, sdiCode: "", pec: "" })).toEqual(["Serve il codice SDI oppure la PEC"]);
    expect(billingProfileProblems({ ...ok, vatNumber: "123" })).toEqual(["Partita IVA: servono 11 cifre"]);
  });

  it("pagano e annullano solo titolare e amministratori", () => {
    expect(canManageSubscription(["titolare"])).toBe(true);
    expect(canManageSubscription(["operatore", "amministratore"])).toBe(true);
    expect(canManageSubscription(["operatore", "trasportatore"])).toBe(false);
  });

  it("fatture da emettere: solo i pagamenti riusciti, fatturato quando c'è numero e data", () => {
    const paid = { outcome: "riuscito" as const, invoice: null };
    const done = { outcome: "riuscito" as const, invoice: { number: "123", date: "2026-12-01" } };
    const failed = { outcome: "fallito" as const, invoice: null };
    expect(invoiceReminderState(paid)).toBe("da_fatturare");
    expect(invoiceReminderState(done)).toBe("fatturato");
    expect(invoiceReminderState(failed)).toBeNull();
    expect(countToInvoice([paid, done, failed, paid])).toBe(2);
  });

  it("copia dati: SDI se presente, altrimenti PEC", () => {
    const base = { legalName: "Esempio Srl", vatNumber: "12345678901", taxCode: "12345678901", address: "Via Roma 1, Roma", sdiCode: "ABC1234", pec: "" };
    expect(billingProfileText(base)).toBe("Esempio Srl\nP.IVA 12345678901\nC.F. 12345678901\nVia Roma 1, Roma\nSDI ABC1234");
    expect(billingProfileText({ ...base, sdiCode: "", pec: "esempio@pec.it" })).toContain("PEC esempio@pec.it");
  });
});
