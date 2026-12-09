import { describe, expect, it } from "vitest";
import { isPlatformDemoPath } from "./platform-demo-visibility";

describe("administration without demo data", () => {
  it.each([
    "/piattaforma/assistenza", "/piattaforma/analisi", "/piattaforma/abbonamenti",
    "/piattaforma/impostazioni", "/piattaforma/icone-app", "/piattaforma-anteprima",
    "/piattaforma/pannello-anteprima", "/piattaforma/registro-anteprima",
    "/piattaforma/ordini-anteprima", "/piattaforma/assistenza/",
  ])("hides demo content even at a direct URL: %s", (path) => {
    expect(isPlatformDemoPath(path)).toBe(true);
  });
  it.each([
    "/piattaforma", "/piattaforma/aziende", "/piattaforma/utenti",
    "/piattaforma/registro", "/piattaforma/team", "/piattaforma/richieste-vendo",
    "/piattaforma/statistiche", "/piattaforma-accesso",
  ])("preserves real pages and access: %s", (path) => {
    expect(isPlatformDemoPath(path)).toBe(false);
  });
});