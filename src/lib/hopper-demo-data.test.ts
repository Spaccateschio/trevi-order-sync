import { describe, expect, it } from "vitest";

import { DEMO_ARTICLES, DEMO_HOPPERS, DEMO_ORDER, MANUAL_NO_HOPPER, MANUAL_UNIT, buildSampleResponse, resolveLine, searchArticles, shortCustomerName } from "./hopper-demo-data";

describe("mockup Tramogge: regole della risposta", () => {
  it("la forma breve toglie la forma societaria e non taglia a metà parola", () => {
    expect(shortCustomerName("TRATTORIA DEL BUON RICORDO DI ROSSI MARIO E FIGLI SNC")).toBe("TRATTORIA DEL BUON");
    expect(shortCustomerName("ALDER SRL")).toBe("ALDER");
    expect(shortCustomerName("ZIA BETTA S.R.L.")).toBe("ZIA BETTA");
    expect(shortCustomerName("3 EMME ROMA SRL")).toBe("3 EMME ROMA");
    expect(shortCustomerName("RIPOSATI GIOVANNI SAS DI ALDER JANETTE ELIZABETH & C.")).toBe("RIPOSATI GIOVANNI");
    expect(shortCustomerName("AIELLO CESARE")).toBe("AIELLO CESARE");
    expect(shortCustomerName("SRL")).toBe("SRL");
    expect(shortCustomerName("SUPERCALIFRAGILISTICHESPIRALIDOSO SPA")).toBe("SUPERCALIFRAGILISTIC");
    expect(shortCustomerName("TRATTORIA DEL BUON RICORDO SNC", "Buon Ricordo")).toBe("Buon Ricordo");
    for (const name of ["TRATTORIA DEL BUON RICORDO DI ROSSI MARIO E FIGLI SNC", "RIPOSATI GIOVANNI SAS DI ALDER JANETTE ELIZABETH & C."]) {
      expect(shortCustomerName(name).length).toBeLessThanOrEqual(20);
    }
  });

  it("la ricerca articoli trova per codice o descrizione senza distinguere maiuscole", () => {
    expect(DEMO_ARTICLES.length).toBeGreaterThanOrEqual(40);
    expect(searchArticles(DEMO_ARTICLES, "pata").map((a) => a.code)).toEqual(["0101", "0107", "0108"]);
    expect(searchArticles(DEMO_ARTICLES, "0205").map((a) => a.description)).toEqual(["LIMONI"]);
    expect(searchArticles(DEMO_ARTICLES, "  ")).toHaveLength(DEMO_ARTICLES.length);
    expect(searchArticles(DEMO_ARTICLES, "xyz")).toEqual([]);
  });

  it("riga con codice associato a una tramoggia attiva: tramoggia, nota riportata senza interpretarla", () => {
    const line = DEMO_ORDER.lines[1]!;
    const r = resolveLine(line, DEMO_HOPPERS, DEMO_ARTICLES);
    expect(r.hopper?.boardCode).toBe("T2");
    expect(r.manual).toBeNull();
  });

  it("riga a numero su articolo al chilo e articolo senza tramoggia: manuale", () => {
    expect(resolveLine(DEMO_ORDER.lines[2]!, DEMO_HOPPERS, DEMO_ARTICLES)).toEqual({ hopper: null, manual: MANUAL_UNIT });
    expect(resolveLine(DEMO_ORDER.lines[3]!, DEMO_HOPPERS, DEMO_ARTICLES)).toEqual({ hopper: null, manual: MANUAL_NO_HOPPER });
  });

  it("una tramoggia disattivata rende manuale la sua riga", () => {
    const off = DEMO_HOPPERS.map((h) => (h.id === "h1" ? { ...h, active: false } : h));
    expect(resolveLine(DEMO_ORDER.lines[0]!, off, DEMO_ARTICLES).manual).toBe(MANUAL_NO_HOPPER);
  });

  it("la risposta contiene solo i campi ammessi, mai prezzi o dati interni", () => {
    const res = buildSampleResponse(DEMO_ORDER, DEMO_HOPPERS, DEMO_ARTICLES);
    expect(Object.keys(res)).toEqual(["ordine", "cliente", "righe"]);
    expect(Object.keys(res.cliente!)).toEqual(["ragione_sociale", "breve"]);
    expect(Object.keys(res.righe![0]!)).toEqual(["codice", "descrizione", "quantita", "unita", "nota", "tramoggia", "manuale"]);
    expect(JSON.stringify(res)).not.toMatch(/prezzo|price|trasportatore|giro|incass/i);
  });

  it("senza tramogge attive non c'è nessun ordine da servire", () => {
    const res = buildSampleResponse(DEMO_ORDER, [], DEMO_ARTICLES);
    expect(res.ordine).toBeNull();
  });
});
