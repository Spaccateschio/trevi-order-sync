import { describe, expect, it } from "vitest";
import { shouldOfferUpdate } from "./app-version";

const base = { current: "2026.12.09.0535", reloadedFor: null, dismissed: null };

describe("shouldOfferUpdate", () => {
  it("non propone nulla se la versione è la stessa", () => {
    expect(shouldOfferUpdate({ ...base, latest: "2026.12.09.0535" })).toBe(false);
  });
  it("propone l'aggiornamento quando ne esiste una diversa", () => {
    expect(shouldOfferUpdate({ ...base, latest: "2026.12.10.0800" })).toBe(true);
  });
  it("non propone nulla se il server non risponde", () => {
    expect(shouldOfferUpdate({ ...base, latest: null })).toBe(false);
  });
  it("non ripropone la versione per cui ha già ricaricato", () => {
    expect(shouldOfferUpdate({ ...base, latest: "2026.12.10.0800", reloadedFor: "2026.12.10.0800" })).toBe(false);
  });
  it("non ripropone la versione ignorata, ma propone la successiva", () => {
    expect(shouldOfferUpdate({ ...base, latest: "2026.12.10.0800", dismissed: "2026.12.10.0800" })).toBe(false);
    expect(shouldOfferUpdate({ ...base, latest: "2026.12.11.0900", dismissed: "2026.12.10.0800" })).toBe(true);
  });
});
