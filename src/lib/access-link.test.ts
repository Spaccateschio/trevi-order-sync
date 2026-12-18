import { describe, expect, it } from "vitest";
import { accessLinkKind } from "./access-link";

describe("accessLinkKind", () => {
  it("porta a scegliere la password con un link di recupero o di invito", () => {
    expect(accessLinkKind("#access_token=a&refresh_token=b&type=recovery")).toBe("password");
    expect(accessLinkKind("#access_token=a&refresh_token=b&type=invite")).toBe("password");
  });
  it("riconosce il link scaduto o già usato, nel frammento o nei parametri", () => {
    expect(accessLinkKind("#error=access_denied&error_code=otp_expired&error_description=x")).toBe("expired");
    expect(accessLinkKind("", "?error=access_denied&error_code=otp_expired")).toBe("expired");
  });
  it("lascia stare un accesso normale o un indirizzo senza link", () => {
    expect(accessLinkKind("#access_token=a&refresh_token=b&type=signup")).toBeNull();
    expect(accessLinkKind("#type=recovery")).toBeNull();
    expect(accessLinkKind("#servizi", "?modo=registrazione")).toBeNull();
    expect(accessLinkKind("")).toBeNull();
  });
});
