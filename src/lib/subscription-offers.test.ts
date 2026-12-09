import { describe, expect, it } from "vitest";
import { fillOfferText, giftCodeMatches, offerValues, selectableOffers, type Offer } from "./subscription-offers";

const base: Offer = { id: "a", kind: "abbonamento", name: "Mensile", amount: 26, currency: "EUR", period: "mensile", trialDays: null, giftMonths: null, giftCode: null, text: "", active: true };

describe("offer texts filled from platform values", () => {
  it("uses the general trial days when the offer has none of its own", () => {
    expect(offerValues(base, 20)["giorni_prova"]).toBe("20");
    expect(offerValues({ ...base, trialDays: 30 }, 20)["giorni_prova"]).toBe("30");
  });
  it("fills price and trial days into the text", () => {
    const { text, missing } = fillOfferText("Prova di {giorni_prova} giorni, poi {prezzo}.", offerValues(base, 20));
    expect(text).toContain("Prova di 20 giorni");
    expect(text).toContain("26,00");
    expect(text).toContain("al mese");
    expect(missing).toEqual([]);
  });
  it("shows the monthly equivalent of a yearly price", () => {
    const yearly = offerValues({ ...base, amount: 239.88, period: "annuale" }, 20);
    expect(yearly["prezzo_al_mese"]).toContain("19,99");
  });
  it("keeps a placeholder visible and reports it when the value is missing", () => {
    const { text, missing } = fillOfferText("Costa {prezzo}, regalo {mesi_regalo} mesi, {altro}.", offerValues({ ...base, amount: null }, 20));
    expect(text).toContain("{prezzo}");
    expect(missing).toEqual(["prezzo", "mesi_regalo", "altro"]);
  });
});

describe("gift vouchers and selectable offers", () => {
  const gift: Offer = { ...base, id: "g", kind: "buono_regalo", giftMonths: 3, giftCode: "REGALO-ESEMPIO" };
  it("accepts only the exact code, ignoring spaces and case", () => {
    expect(giftCodeMatches(gift, "  regalo-esempio ")).toBe(true);
    expect(giftCodeMatches(gift, "REGALO")).toBe(false);
    expect(giftCodeMatches(base, "REGALO-ESEMPIO")).toBe(false);
  });
  it("offers only the active containers", () => {
    expect(selectableOffers([base, { ...gift, active: false }]).map((o) => o.id)).toEqual(["a"]);
  });
});
