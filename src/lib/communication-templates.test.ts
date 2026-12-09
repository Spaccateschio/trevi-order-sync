import { describe, expect, it } from "vitest";

import type { ContabDoc } from "@/lib/incassi/contabilita-view";
import { channelContact, dueState, insertPlaceholder, renderTemplate, renderText, unpaidDocuments, whatsappLink, type CommContext } from "./communication-templates";

const doc = (p: Partial<ContabDoc> & { documento_id: string }): ContabDoc => ({ tipo: "I", sottotipo: null, numero: null, anno: 2026, data: null, totale: null, pagato: null, residuo: null, abbuono: null, rettifiche: null, stato_pagamento: null, scadenza: null, fattura: null, destinazione: null, ...p });
const docs = [
  doc({ documento_id: "b", numero: "120", data: "2026-11-20", scadenza: "2026-12-20", residuo: 100 }),
  doc({ documento_id: "a", numero: "98", data: "2026-10-05", scadenza: "2026-11-05", residuo: 250.5, stato_pagamento: "parziale" }),
  doc({ documento_id: "c", numero: "70", data: "2026-09-01", scadenza: "2026-10-01", residuo: 0, stato_pagamento: "pagato" }),
];
const ctx: CommContext = { sender: { name: "Fornitore Esempio SRL" }, recipient: { name: "Trattoria Esempio" }, date: "2026-12-09", documents: docs, saldo: 350.5 };

describe("modelli comunicazioni", () => {
  it("elenca solo i documenti non pagati, dal più vecchio", () => {
    expect(unpaidDocuments(docs).map((d) => d.numero)).toEqual(["98", "120"]);
  });
  it("compila importi, elenco e documento più vecchio", () => {
    const r = renderText("[Dest. - Denominazione] [Data] [Totale Pagamenti] [Saldo] [Numero documento] [Scadenza]\n[Elenco Pagamenti]", ctx, "email");
    expect(r.missing).toEqual([]);
    expect(r.text).toContain("Trattoria Esempio 09/12/2026 350,50 € 350,50 € Fattura 98 05/11/2026");
    expect(r.text).toContain("- Fattura 98 – del 05/10/2026 – scadenza 05/11/2026 – 250,50 €");
    expect(r.text).not.toContain("Fattura 70");
  });
  it("scrive le migliaia con il punto", () => {
    expect(renderText("[Saldo]", { ...ctx, saldo: 1840.6 }, "email").text).toBe("1.840,60 €");
  });
  it("segnala i campi senza dato invece di lasciarli vuoti", () => {
    const r = renderText("IBAN: [Mitt. - IBAN] [Campo sconosciuto]", ctx, "email");
    expect(r.missing).toEqual(["Mitt. - IBAN"]);
    expect(r.text).toBe("IBAN: [Mitt. - IBAN] [Campo sconosciuto]");
  });
  it("WhatsApp non ha oggetto", () => {
    expect(renderTemplate({ channel: "whatsapp", subject: "[Saldo]", body: "Ciao" }, ctx).subject).toBe("");
  });
  it("distingue scaduto, in scadenza e senza data", () => {
    expect(dueState(docs, "2026-12-09")).toBe("scaduto");
    expect(dueState([docs[0]!], "2026-12-15")).toBe("in_scadenza");
    expect(dueState([docs[0]!], "2026-12-01")).toBe("da_pagare");
    expect(dueState([doc({ documento_id: "x", residuo: 10 })], "2026-12-09")).toBe("da_pagare");
    expect(dueState([docs[2]!], "2026-12-09")).toBe("nessuno");
  });
  it("inserisce il segnaposto nel punto del cursore", () => {
    expect(insertPlaceholder("Gentile ,", "Dest. - Denominazione", 8, 8)).toEqual({ text: "Gentile [Dest. - Denominazione],", cursor: 31 });
  });
  it("esclude chi non ha il recapito del canale", () => {
    expect(channelContact("email", { email: " " }).problem).toBe("Manca l'indirizzo e-mail");
    expect(channelContact("whatsapp", { phone: "06 1234567" }).problem).toBe("Numero senza prefisso internazionale");
    expect(channelContact("whatsapp", { phone: "+39 333 1234567" }).value).toBe("+39 333 1234567");
    expect(channelContact("lettera", {}).problem).toBeNull();
  });
  it("costruisce il link WhatsApp con il testo già scritto", () => {
    expect(whatsappLink("+39 333 1234567", "Ciao, saldo 10 €")).toBe("https://wa.me/393331234567?text=Ciao%2C%20saldo%2010%20%E2%82%AC");
  });
});
