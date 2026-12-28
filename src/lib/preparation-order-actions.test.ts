import { describe, expect, it } from "vitest";
import { canManagePreparationOrder, preparationAddressLabel, preparationDeliveryInput, preparationTomorrow } from "./preparation";

describe("Azioni consegna Preparazione", () => {
  it("solo un permesso verificato abilita matita e X su un ordine inviato", () => {
    expect(canManagePreparationOrder({ canManage: true, status: "inviato" })).toBe(true);
    expect(canManagePreparationOrder({ status: "inviato" })).toBe(false);
    expect(canManagePreparationOrder({ canManage: false, status: "inviato" })).toBe(false);
  });
  it("consegnati, chiusi e annullati non hanno azioni", () => {
    for (const status of ["consegnato", "chiuso", "annullato", "parzialmente_consegnato"])
      expect(canManagePreparationOrder({ canManage: true, status })).toBe(false);
    expect(canManagePreparationOrder({ canManage: true, status: "inviato", delivered: true })).toBe(false);
  });
  it("Domani usa il giorno italiano anche al cambio anno", () => {
    expect(preparationTomorrow(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-02");
    expect(preparationTomorrow(new Date("2026-12-28T05:00:00Z"))).toBe("2026-12-29");
  });
  it("l'indirizzo solo ordine è riconoscibile e quello normale non cambia", () => {
    expect(preparationAddressLabel({ address: "Via Prova 1", addressKind: "solo_ordine" })).toBe("Indirizzo solo per quest'ordine: Via Prova 1");
    expect(preparationAddressLabel({ address: "Via Prova 1" })).toBe("Via Prova 1");
  });
  it("nessun cambio cliente può entrare nella richiesta di consegna", () => {
    const parsed = preparationDeliveryInput.parse({ orderId: "00000000-0000-4000-8000-000000000001", date: "2026-12-29", timeFrom: "07:30", timeTo: null, address: null, customerId: "altro" });
    expect(parsed).not.toHaveProperty("customerId");
  });
  it("indirizzo manuale deve avere via, CAP, città e provincia", () => {
    const input = { orderId: "00000000-0000-4000-8000-000000000001", date: "2026-12-29", timeFrom: null, timeTo: null, address: { kind: "solo_ordine", address: "Via Prova 1", postcode: "00100", city: "Roma", province: "RM", note: "Ingresso B" } };
    expect(preparationDeliveryInput.safeParse(input).success).toBe(true);
    expect(preparationDeliveryInput.safeParse({ ...input, address: { ...input.address, postcode: "" } }).success).toBe(false);
  });
});
