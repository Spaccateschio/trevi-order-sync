import { describe, expect, it } from "vitest";

import { PUSH_TYPES, allowedPushTypes, enabledPushTypes, pushMessage, pushStatus } from "./push-notification-rules";

describe("avvisi per ruolo", () => {
  it("amministratore: tutti e cinque i tipi", () => {
    expect(allowedPushTypes(["amministratore"])).toEqual(["ordine_inserito", "ordine_in_preparazione", "ordine_preparato", "ordine_consegnato", "richiesta_modifica"]);
  });
  it("operatore: inserito e in preparazione", () => {
    expect(allowedPushTypes(["operatore"])).toEqual(["ordine_inserito", "ordine_in_preparazione"]);
  });
  it("trasportatore: solo preparato, mai inserito", () => {
    expect(allowedPushTypes(["trasportatore"])).toEqual(["ordine_preparato"]);
  });
  it("più ruoli: basta che uno lo consenta", () => {
    expect(allowedPushTypes(["trasportatore", "operatore"])).toEqual(["ordine_inserito", "ordine_in_preparazione", "ordine_preparato"]);
  });
  it("ognuno può spegnere un tipo, ma non accendere quelli non consentiti", () => {
    expect(enabledPushTypes(["operatore"], ["ordine_inserito"])).toEqual(["ordine_in_preparazione"]);
    expect(enabledPushTypes(["trasportatore"], [])).not.toContain("ordine_inserito");
    expect(enabledPushTypes(["operatore"], [])).not.toContain("ordine_consegnato");
  });
});

describe("stato del telefono", () => {
  it("un impedimento del telefono vince sull'interruttore", () => {
    expect(pushStatus("non_supportato", true)).toBe("non_supportato");
    expect(pushStatus("bloccato", true)).toBe("bloccato");
    expect(pushStatus("non_installata", true)).toBe("non_installata");
  });
  it("telefono pronto: attivo solo con l'interruttore acceso", () => {
    expect(pushStatus("pronto", true)).toBe("attivo");
    expect(pushStatus("pronto", false)).toBe("spento");
  });
});

describe("testo dell'avviso", () => {
  const order = { number: "ORD-2026-00042", customer: "Trattoria Esempio" };
  it("titolo = cliente, testo = tipo di evento + numero d'ordine", () => {
    expect(pushMessage("ordine_inserito", order)).toEqual({ title: "Trattoria Esempio", body: "Ordine inserito ORD-2026-00042" });
    expect(pushMessage("ordine_in_preparazione", order).body).toBe("Ordine in preparazione ORD-2026-00042");
    expect(pushMessage("ordine_preparato", order).body).toBe("Ordine preparato ORD-2026-00042");
    expect(pushMessage("ordine_consegnato", order).body).toBe("Ordine consegnato ORD-2026-00042");
  });
  it("nessun tipo contiene importi", () => {
    for (const type of PUSH_TYPES) {
      const message = pushMessage(type, order);
      expect(`${message.title} ${message.body}`).not.toMatch(/€|\d+,\d{2}/);
    }
  });
  it("richiesta di modifica: solo numero d'ordine, senza nota del cliente", () => {
    expect(pushMessage("richiesta_modifica", order).body).toBe("Richiesta di modifica ORD-2026-00042");
  });
});
