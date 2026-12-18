import { describe, expect, it } from "vitest";
import { canDecideCustomerLink, customerLinkCompanyToActivate, customerLinkRefusalError, parseCustomerLinkRequests, type CustomerLinkItem } from "./customer-link-requests";
const base: CustomerLinkItem = { id: "item", recordId: "record", name: "Azienda", vat: null, state: "in_attesa", reason: null, recipient: true, canApprove: false, buyerCompanyId: "company" };
describe("decisioni reali sulle associazioni", () => {
  it("il destinatario decide una richiesta in attesa", () => expect(canDecideCustomerLink(base, false)).toBe(true));
  it("un altro account non può confermare", () => expect(canDecideCustomerLink({ ...base, recipient: false }, false)).toBe(false));
  it("l'email scelta dal fornitore conferma anche una richiesta rimasta in attesa del titolare", () => expect(canDecideCustomerLink({ ...base, state: "in_attesa_amministratore" }, false)).toBe(true));
  it("un altro account non conferma la richiesta rimasta in attesa", () => expect(canDecideCustomerLink({ ...base, recipient: false, state: "in_attesa_amministratore" }, false)).toBe(false));
  it("solo il titolare può approvare la richiesta in attesa", () => {
    expect(canDecideCustomerLink({ ...base, canApprove: true, state: "in_attesa_amministratore" }, true)).toBe(true);
    expect(canDecideCustomerLink({ ...base, canApprove: false, state: "in_attesa_amministratore" }, true)).toBe(false);
  });
  it("dopo approvazione il destinatario completa", () => expect(canDecideCustomerLink({ ...base, state: "approvata" }, false)).toBe(true));
  it.each(["confermata", "rifiutata", "annullata"] as const)("non riapre una richiesta %s", (state) => expect(canDecideCustomerLink({ ...base, state, canApprove: true }, false)).toBe(false));
  it("il motivo del rifiuto è obbligatorio", () => expect(customerLinkRefusalError("  ")).not.toBeNull());
  it("il motivo ha massimo 500 caratteri", () => {
    expect(customerLinkRefusalError("x".repeat(500))).toBeNull();
    expect(customerLinkRefusalError("x".repeat(501))).not.toBeNull();
  });
  it("non interpreta risposte sconosciute come confermate", () => expect(() => parseCustomerLinkRequests([{ id: "a", items: [{ ...base, state: "unexpected" }] }])).toThrow());
  it("apre l'azienda associata solo dopo la conferma finale", () => {
    const requests = [{ id: "request", supplierName: "Fornitore", ownerEmail: "cliente@example.it", expiresAt: "2026-12-31", emailState: "inviata" as const, items: [base] }];
    expect(customerLinkCompanyToActivate(requests, "item", "confermata")).toBe("company");
    expect(customerLinkCompanyToActivate(requests, "item", "in_attesa_amministratore")).toBeNull();
    expect(customerLinkCompanyToActivate(requests, "item", "rifiutata")).toBeNull();
  });
});

describe("email di associazione", () => {
  it("il template mostra le aziende e porta alla Dashboard pubblica", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { createElement } = await import("react");
    const { template } = await import("./email-templates/associazione-aziende");
    const html = renderToStaticMarkup(createElement(template.component, { sellerName: "Fornitore collaudo", companies: ["Azienda A", "Azienda B"], dashboardLink: "https://suitefficio.com/dashboard" }));
    expect(html).toContain("Azienda A");
    expect(html).toContain("Azienda B");
    expect(html).toContain('href="https://suitefficio.com/dashboard"');
    expect(html).toContain("diventa amministratore delle aziende confermate");
  });

  it("il pulsante «Crea il tuo accesso» porta alla pagina della password", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { createElement } = await import("react");
    const { template } = await import("./email-templates/associazione-aziende");
    const html = renderToStaticMarkup(
      createElement(template.component, {
        sellerName: "Fornitore collaudo",
        companies: ["Azienda A"],
        dashboardLink: "https://suitefficio.com/dashboard",
        accessLink: "https://suitefficio.com/crea-accesso?r=3f2a1b4c-5d6e-7f80-91a2-b3c4d5e6f708&t=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      }),
    );
    expect(html).toContain("Crea il tuo accesso");
    expect(html).toContain("https://suitefficio.com/crea-accesso?r=");
  });

  it("senza token l'email resta leggibile e porta alla Dashboard", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { createElement } = await import("react");
    const { template } = await import("./email-templates/associazione-aziende");
    const html = renderToStaticMarkup(
      createElement(template.component, {
        sellerName: "Fornitore collaudo",
        companies: ["Azienda A"],
        dashboardLink: "https://suitefficio.com/dashboard",
      }),
    );
    expect(html).not.toContain("Crea il tuo accesso");
    expect(html).toContain('href="https://suitefficio.com/dashboard"');
  });
});
