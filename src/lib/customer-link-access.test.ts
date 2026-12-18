import { describe, expect, it } from "vitest";

import { customerLinkAccessUrl, customerLinkDashboardUrl } from "./customer-link-access";

const REQUEST_ID = "3f2a1b4c-5d6e-7f80-91a2-b3c4d5e6f708";
const TOKEN = "a".repeat(64);

describe("link di accesso dall'email di associazione", () => {
  it("porta alla pagina dove si sceglie la password", () => {
    expect(customerLinkAccessUrl(REQUEST_ID, TOKEN)).toBe(
      `https://suitefficio.com/crea-accesso?r=${REQUEST_ID}&t=${TOKEN}`,
    );
  });

  it("non accetta un codice troppo corto", () => {
    expect(() => customerLinkAccessUrl(REQUEST_ID, "abc")).toThrow();
  });

  it("non accetta un identificativo di richiesta sconosciuto", () => {
    expect(() => customerLinkAccessUrl("non-uuid", TOKEN)).toThrow();
  });

  it("la Dashboard resta l'indirizzo pubblico", () => {
    expect(customerLinkDashboardUrl()).toBe("https://suitefficio.com/dashboard");
  });
});
