import { describe, expect, it } from "vitest";

import { PUSH_TYPES, allowedPushTypes, enabledPushTypes, pushMessage, pushStatus, demoPushEvent, demoPushRecipients } from "./push-notification-rules";

describe("avvisi per ruolo", () => {
  it("amministratore: tutti e sette i tipi", () => {
    expect(allowedPushTypes(["amministratore"])).toEqual(["ordine_inserito", "ordine_in_preparazione", "ordine_preparato", "ordine_in_consegna", "ordine_consegnato", "richiesta_modifica", "ordine_annullato"]);
  });
  it("operatore: inserito, in preparazione e annullato", () => {
    expect(allowedPushTypes(["operatore"])).toEqual(["ordine_inserito", "ordine_in_preparazione", "ordine_annullato"]);
  });
  it("trasportatore: solo preparato, mai inserito", () => {
    expect(allowedPushTypes(["trasportatore"])).toEqual(["ordine_preparato"]);
  });
  it("più ruoli: basta che uno lo consenta", () => {
    expect(allowedPushTypes(["trasportatore", "operatore"])).toEqual(["ordine_inserito", "ordine_in_preparazione", "ordine_preparato", "ordine_annullato"]);
  });
  it("ognuno può spegnere un tipo, ma non accendere quelli non consentiti", () => {
    expect(enabledPushTypes(["operatore"], ["ordine_inserito"])).toEqual(["ordine_in_preparazione", "ordine_annullato"]);
    expect(enabledPushTypes(["trasportatore"], [])).not.toContain("ordine_annullato");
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
    expect(pushMessage("ordine_in_consegna", order).body).toBe("Ordine in consegna ORD-2026-00042");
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
  it("ordine annullato: cliente e numero d'ordine", () => {
    expect(pushMessage("ordine_annullato", order)).toEqual({ title: "Trattoria Esempio", body: "Ordine annullato ORD-2026-00042" });
  });
});

describe("sorgenti simulate e doppioni", () => {
  it("ready e DDT collegato producono la stessa chiave preparato, in entrambi gli ordini", () => {
    const ready = demoPushEvent({ orderId: "o1", source: "ready" });
    const ddt = demoPushEvent({ orderId: "o1", source: "linked_ddt" });
    expect(ready).toEqual({ type: "ordine_preparato", key: "o1:ordine_preparato" });
    expect(ddt).toEqual(ready);
    expect(new Set([ddt?.key, ready?.key]).size).toBe(1);
  });
  it("il telefonico crea sempre preparato, anche dopo la presa in carico del DDT", () => {
    demoPushEvent({ orderId: "precedente", source: "in_carico" });
    expect(demoPushEvent({ orderId: "telefonico-nuovo", source: "phone_create" })).toEqual({ type: "ordine_preparato", key: "telefonico-nuovo:ordine_preparato" });
  });
  it("un nuovo ordine telefonico non condivide la chiave del precedente", () => {
    expect(demoPushEvent({ orderId: "nuovo", source: "phone_create" })?.key).not.toBe(demoPushEvent({ orderId: "vecchio", source: "phone_create" })?.key);
  });
  it("il telefonico non genera inserito", () => {
    expect(demoPushEvent({ orderId: "o1", source: "phone_create" })?.type).toBe("ordine_preparato");
  });
  it("take e assign richiedono un preparatore e condividono la chiave", () => {
    expect(demoPushEvent({ orderId: "o1", source: "assign", hasPreparer: false })).toBeNull();
    expect(demoPushEvent({ orderId: "o1", source: "take", hasPreparer: false })).toBeNull();
    expect(demoPushEvent({ orderId: "o1", source: "take", hasPreparer: true })).toEqual({ type: "ordine_in_preparazione", key: "o1:ordine_in_preparazione" });
    expect(demoPushEvent({ orderId: "o1", source: "assign", hasPreparer: true })).toEqual(demoPushEvent({ orderId: "o1", source: "take", hasPreparer: true }));
  });
  it("presa in carico significa in consegna, non consegnato", () => {
    expect(demoPushEvent({ orderId: "o1", source: "in_carico" })?.type).toBe("ordine_in_consegna");
  });
  it("consegnato richiede l'esito consegnato, non il solo orario", () => {
    expect(demoPushEvent({ orderId: "o1", source: "delivery" })).toBeNull();
    expect(demoPushEvent({ orderId: "o1", source: "delivery", deliveryState: "non_consegnato" })).toBeNull();
    expect(demoPushEvent({ orderId: "o1", source: "delivery", deliveryState: "consegnato" })?.type).toBe("ordine_consegnato");
  });
  it("richieste diverse hanno chiavi diverse, una richiesta ripetuta no", () => {
    expect(demoPushEvent({ orderId: "o1", source: "change_request" })).toBeNull();
    const first = demoPushEvent({ orderId: "o1", source: "change_request", requestId: "r1" });
    expect(first?.key).toBe("o1:richiesta_modifica:r1");
    expect(first?.key).not.toBe(demoPushEvent({ orderId: "o1", source: "change_request", requestId: "r2" })?.key);
  });
  it("esclude l'autore, rispetta spegnimenti e non duplica persone con più ruoli", () => {
    const people = [
      { userId: "autore", roles: ["amministratore"] as const, switchedOff: [] },
      { userId: "autista", roles: ["trasportatore", "amministratore"] as const, switchedOff: [] },
      { userId: "spento", roles: ["amministratore"] as const, switchedOff: ["ordine_preparato"] as const },
      { userId: "operatore", roles: ["operatore"] as const, switchedOff: [] },
    ];
    expect(demoPushRecipients("ordine_preparato", people, "autore")).toEqual(["autista"]);
    expect(demoPushRecipients("ordine_in_consegna", people, "autore")).toEqual(["autista", "spento"]);
  });
});
