import { describe, expect, it } from "vitest";

import { DEFAULT_PRICE_POPUP_TEXT, priceListUpdatedLine, pricePopupText, showsPricePopupIcon } from "./price-popup";

describe("popup prezzo", () => {
  it("usa il testo predefinito se il fornitore non ha scritto nulla", () => {
    expect(DEFAULT_PRICE_POPUP_TEXT).toBe(
      "Prezzo indicativo, aggiornato in base al listino inviato da Danea. Può variare e non vale per consegne a molti giorni di distanza. Il prezzo definitivo è quello applicato dal fornitore alla consegna.",
    );
    expect(pricePopupText(null)).toBe(DEFAULT_PRICE_POPUP_TEXT);
    expect(pricePopupText("   ")).toBe(DEFAULT_PRICE_POPUP_TEXT);
  });

  it("usa il testo del fornitore quando c'è", () => {
    expect(pricePopupText("  Prezzi fissi per tutto l'anno. ")).toBe("Prezzi fissi per tutto l'anno.");
  });

  it("nasconde l'icona se il fornitore l'ha spenta", () => {
    expect(showsPricePopupIcon({ showIcon: false })).toBe(false);
    expect(showsPricePopupIcon({ showIcon: true })).toBe(true);
  });

  it("mostra la data del listino solo se esiste", () => {
    expect(priceListUpdatedLine(null)).toBeNull();
    expect(priceListUpdatedLine("non-una-data")).toBeNull();
    expect(priceListUpdatedLine("2026-12-09T05:10:00Z")).toBe("Listino aggiornato il 09/12/2026");
  });
});
