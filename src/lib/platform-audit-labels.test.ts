import { describe, expect, it } from "vitest";

import { describeAuditEvent, readableTechnicalName, TRANSLATED_AUDIT_KEYS } from "./platform-audit-labels";

const names = { actor: "Marco Rossi", person: "Luca Bianchi", company: "Bar Aurora" };
const text = (section: string, action: string, details: unknown = {}) => describeAuditEvent({ section, action, details }, names).text;

describe("traduzione del registro piattaforma", () => {
  it("copre le azioni esistenti", () => {
    expect(TRANSLATED_AUDIT_KEYS.sort()).toEqual([
      "analisi/aperta", "aziende/sell_request.approved", "aziende/sell_request.rejected",
      "impostazioni/galleria_categoria_aggiunta", "impostazioni/galleria_immagine_archiviata", "impostazioni/galleria_immagine_foto_ripristinata",
      "impostazioni/galleria_immagine_ripristinata", "impostazioni/galleria_immagine_sostituita", "impostazioni/galleria_immagini_salvata",
      "team/aggiungi_membro", "team/disattiva_membro", "team/modifica_membro", "team/riattiva_membro",
    ]);
  });
  it("apertura delle analisi dice quale pagina, senza inventarla", () => {
    expect(text("analisi", "aperta", { sezione: "prezzi" })).toBe("Marco Rossi ha aperto le analisi: Prezzi medi");
    expect(text("analisi", "aperta", { sezione: "sconosciuta" })).toBe("Marco Rossi ha aperto le analisi");
  });
  it("galleria_categoria_aggiunta dice il livello e il nome", () => {
    expect(text("impostazioni", "galleria_categoria_aggiunta", { name: "Ferramenta", level: 0 })).toBe("Marco Rossi ha aggiunto un settore alla galleria: Ferramenta");
    expect(text("impostazioni", "galleria_categoria_aggiunta", { name: "Insalata", level: 2 })).toBe("Marco Rossi ha aggiunto una sottocategoria alla galleria: Insalata");
  });
  it("aggiungi_membro", () => expect(text("team", "aggiungi_membro")).toBe("Marco Rossi ha aggiunto Luca Bianchi al team"));
  it("modifica_membro", () => expect(text("team", "modifica_membro")).toBe("Marco Rossi ha modificato i permessi di Luca Bianchi"));
  it("disattiva_membro", () => expect(text("team", "disattiva_membro")).toBe("Marco Rossi ha disattivato Luca Bianchi dal team"));
  it("riattiva_membro dice l'origine solo quando è registrata", () => {
    expect(text("team", "riattiva_membro", { origine: "richiesta_titolare" })).toBe("Luca Bianchi è stato riattivato nel team su richiesta del titolare");
    expect(text("team", "riattiva_membro")).toBe("Luca Bianchi è stato riattivato nel team");
  });
  it("sell_request.approved", () => expect(text("aziende", "sell_request.approved")).toBe("Richiesta di vendita approvata a Bar Aurora"));
  it("sell_request.rejected porta il motivo a parte", () => {
    const d = describeAuditEvent({ section: "aziende", action: "sell_request.rejected", details: { reason: " Partita IVA non valida " } }, names);
    expect(d.text).toBe("Richiesta di vendita rifiutata a Bar Aurora");
    expect(d.reason).toBe("Partita IVA non valida");
    expect(d.kind).toBe("vendita");
  });
  it("archiviazione, ripristino e cambio foto della galleria hanno ciascuno la sua frase", () => {
    expect(text("impostazioni", "galleria_immagine_archiviata", { name: "Litchi" })).toBe("Marco Rossi ha tolto un'immagine dalla galleria (archiviata, non cancellata): Litchi");
    expect(text("impostazioni", "galleria_immagine_ripristinata", { name: "Litchi" })).toBe("Marco Rossi ha rimesso in galleria un'immagine archiviata: Litchi");
    expect(text("impostazioni", "galleria_immagine_sostituita", { name: "Sedano" })).toBe("Marco Rossi ha cambiato la foto di un'immagine della galleria: Sedano");
    expect(text("impostazioni", "galleria_immagine_foto_ripristinata", {})).toBe("Marco Rossi ha rimesso la foto precedente a un'immagine della galleria");
  });
  it("galleria_immagini_salvata porta il nome dell'immagine", () => {
    expect(describeAuditEvent({ section: "impostazioni", action: "galleria_immagini_salvata", details: { name: "Lattuga", image_id: "x" } }, names).text)
      .toBe("Marco Rossi ha salvato un'immagine nella galleria: Lattuga");
    expect(describeAuditEvent({ section: "impostazioni", action: "galleria_immagini_salvata", details: {} }, names).text)
      .toBe("Marco Rossi ha salvato un'immagine nella galleria");
  });
  it("un'azione non tradotta mostra il nome tecnico leggibile, mai vuoto", () => {
    const d = describeAuditEvent({ section: "aziende", action: "sell_request.expired", details: null }, names);
    expect(d).toMatchObject({ text: "Sell request expired · aziende", translated: false, kind: "altro", technical: "aziende · sell_request.expired" });
    expect(describeAuditEvent({ section: "", action: "", details: null }, names).text).toBe("Azione senza nome");
    expect(readableTechnicalName("riattiva_membro")).toBe("Riattiva membro");
  });
  it("la stessa azione in un'altra sezione non viene interpretata", () => {
    expect(describeAuditEvent({ section: "utenti", action: "aggiungi_membro", details: {} }, names).translated).toBe(false);
  });
  it("nomi mancanti non lasciano buchi", () => {
    const none = { actor: null, person: " ", company: null };
    expect(describeAuditEvent({ section: "team", action: "aggiungi_membro", details: {} }, none).text).toBe("Una persona ha aggiunto una persona al team");
    expect(describeAuditEvent({ section: "team", action: "riattiva_membro", details: {} }, none).text).toBe("Una persona è stato riattivato nel team");
    expect(describeAuditEvent({ section: "aziende", action: "sell_request.rejected", details: {} }, none).text).toBe("Richiesta di vendita rifiutata a un'azienda");
  });
});
