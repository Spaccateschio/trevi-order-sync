import { describe, expect, it } from "vitest";

import { CONSENT_SNOOZE_DAYS, CONSENT_VERSION, consentBannerAllowedOn, consentSnoozed, consentSnoozeValue, showConsentBanner } from "./platform-consent";

const NOW = Date.UTC(2026, 11, 16, 10);
const DAY = 86_400_000;

describe("fascia del consenso", () => {
  it("compare solo a chi è collegato e non ha ancora accettato", () => {
    expect(showConsentBanner({ signedIn: true, accepted: false, snoozed: false, pathname: "/" })).toBe(true);
    expect(showConsentBanner({ signedIn: false, accepted: false, snoozed: false, pathname: "/" })).toBe(false);
    expect(showConsentBanner({ signedIn: true, accepted: true, snoozed: false, pathname: "/" })).toBe(false);
  });
  it("«Non ora» la nasconde per 30 giorni, poi torna", () => {
    const value = consentSnoozeValue(NOW);
    expect(consentSnoozed(value, NOW + (CONSENT_SNOOZE_DAYS - 1) * DAY)).toBe(true);
    expect(consentSnoozed(value, NOW + CONSENT_SNOOZE_DAYS * DAY)).toBe(false);
  });
  it("una nuova versione del testo fa tornare la fascia", () => {
    expect(consentSnoozed(consentSnoozeValue(NOW, "vecchia"), NOW + DAY, CONSENT_VERSION)).toBe(false);
    expect(consentSnoozed("illeggibile", NOW)).toBe(false);
    expect(consentSnoozed(null, NOW)).toBe(false);
  });
  it("non compare su accesso, link pubblici e informativa", () => {
    for (const path of ["/auth", "/consegna/abc", "/invito-collaboratore/x", "/informativa-privacy", "/reset-password"]) expect(consentBannerAllowedOn(path)).toBe(false);
    for (const path of ["/", "/acquisti/lista-spesa", "/piattaforma"]) expect(consentBannerAllowedOn(path)).toBe(true);
  });
});
