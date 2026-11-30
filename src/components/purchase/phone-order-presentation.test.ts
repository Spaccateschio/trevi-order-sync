import { describe, expect, it } from "vitest";
import { orderTimeline } from "./order-list-presentation";
import { isAutomaticPhoneOrderNote, phoneDocLines, phoneDocTotal, phoneOrderHeading, phoneOrderTimeline } from "./phone-order-presentation";

describe("phone order timeline", () => {
  it("shows only 4 steps starting from prepared_at", () => {
    const t = phoneOrderTimeline({ status: "inviato", prepared_at: "2026-11-28T07:10:00Z", confirmed_at: "2026-11-28T08:00:00Z", shipped_at: "2026-11-28T09:00:00Z" });
    expect(t.steps.map((s) => s.label)).toEqual(["Ordine preparato", "In consegna", "Consegnato", "Completato"]);
    expect(t.steps[0]!.reachedAt).toBe("2026-11-28T07:10:00Z");
    expect(t.steps[1]!.current).toBe(true);
    expect(t.steps[2]!.reached).toBe(false);
  });
  it("falls back to confirmation time when prepared_at is missing", () => {
    const t = phoneOrderTimeline({ status: "inviato", prepared_at: null, confirmed_at: "2026-11-28T08:00:00Z" });
    expect(t.steps[0]!.reachedAt).toBe("2026-11-28T08:00:00Z");
    expect(t.currentLabel).toBe("Ordine preparato");
  });
  it("normal order bar is unchanged (7 steps)", () => {
    const t = orderTimeline({ status: "inviato", sent_at: "2026-11-28T07:00:00Z", seen_by_supplier_at: null, supplier_received_at: null });
    expect(t.steps.map((s) => s.label)).toEqual(["Inviato", "Visto dal fornitore", "In lavorazione", "Pronto per la consegna", "In consegna", "Consegnato", "Completato"]);
    expect(t.steps[0]!.reachedAt).toBe("2026-11-28T07:00:00Z");
  });
});

describe("phone order DDT lines", () => {
  it("reads price, u.m. and amount from the DDT", () => {
    const [l] = phoneDocLines([{ description: "Mele", customer_product_code: "00-005", qty: "12,5", um: "KG", price: 1.2, total: 15 }]);
    expect(l).toEqual({ description: "Mele", customerProductCode: "00-005", qty: 12.5, um: "KG", price: 1.2, total: 15 });
  });
  it("line without price stays without price and hides the total", () => {
    const lines = phoneDocLines([{ description: "Pere", qty: 3, um: "CS" }, { description: "Mele", qty: 1, um: "KG", price: 2, total: 2 }]);
    expect(lines[0]!.price).toBeNull();
    expect(lines[0]!.total).toBeNull();
    expect(lines[0]!.customerProductCode).toBeNull();
    expect(phoneDocTotal(lines)).toBeNull();
    expect(phoneDocTotal([lines[1]!])).toBe(2);
  });
  it("heading uses DDT number and date", () => {
    expect(phoneOrderHeading({ doc_number: "16626", doc_date: "2026-11-25" })).toBe("Ordine telefonico · DDT n. 16626 del 25/11/2026");
  });
});

describe("nota automatica ordine telefonico", () => {
  it("riconosce solo la nota tecnica generata dal DDT", () => {
    expect(isAutomaticPhoneOrderNote("Ordine telefonico · DDT 16848")).toBe(true);
    expect(isAutomaticPhoneOrderNote("  Ordine telefonico · DDT 16848  ")).toBe(true);
  });
  it("non nasconde note diverse o assenti", () => {
    expect(isAutomaticPhoneOrderNote("Consegnare al piano terra")).toBe(false);
    expect(isAutomaticPhoneOrderNote("Ordine telefonico da richiamare")).toBe(false);
    expect(isAutomaticPhoneOrderNote(null)).toBe(false);
  });
});
