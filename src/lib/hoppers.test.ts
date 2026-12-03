import { describe, expect, it } from "vitest";

import { NAV_ITEMS } from "./navigation";
import {
  HOPPER_KEY_PATTERN,
  buildHopperResponse,
  hopperKeyPrefix,
  hopperLit,
  readHopperKey,
  searchArticles,
  shortCustomerName,
  type HopperOrder,
} from "./hoppers";
import { generateHopperKey, hashHopperKey, newHopperKeyMaterial } from "./hoppers.server";

const headers = (h: Record<string, string>) => ({ get: (name: string) => h[name.toLowerCase()] ?? null });
const line = (over: Partial<HopperOrder["lines"][number]>): HopperOrder["lines"][number] => ({
  itemId: "i", code: "0250", description: "LIMONI SPAGNA", quantity: 2, unit: "kg", note: null, boardCode: "T2", hopperName: "Limoni", manualReason: null, ...over,
});
const order: HopperOrder = {
  id: "o1", number: "ORD-2026-00004", deliveryDate: "2026-12-04", legalName: "RIPOSATI GIOVANNI SRL", displayName: null,
  lines: [
    line({}),
    line({ itemId: "j", code: "1766", description: "MELANZANE TONDE IT", unit: "pz", note: "piccole", boardCode: "T3", hopperName: "Melanzane", manualReason: "unita_diversa" }),
    line({ itemId: "k", code: "0312", description: "PATATE IT ROSSE", boardCode: null, hopperName: null, manualReason: "nessuna_tramoggia" }),
  ],
};

describe("tramogge: risposta della porta di lettura", () => {
  it("contiene solo i campi ammessi: nessun prezzo o dato interno", () => {
    const res = buildHopperResponse({ ...order, price: 9, carrier: "x" } as HopperOrder);
    expect(Object.keys(res)).toEqual(["ordine", "cliente", "righe"]);
    expect(Object.keys(res.ordine!)).toEqual(["id", "numero", "consegna"]);
    expect(Object.keys(res.cliente!)).toEqual(["ragione_sociale", "breve"]);
    expect(Object.keys(res.righe![0]!)).toEqual(["codice", "descrizione", "quantita", "unita", "nota", "tramoggia", "manuale"]);
    expect(JSON.stringify(res)).not.toMatch(/price|prezzo|carrier|itemId/);
  });

  it("riga con tramoggia attiva: tramoggia; unità diversa o nessuna tramoggia: manuale", () => {
    const [lit, unit, none] = buildHopperResponse(order).righe!;
    expect(lit).toMatchObject({ tramoggia: { codice_scheda: "T2", nome: "Limoni" }, manuale: null });
    expect(unit).toMatchObject({ tramoggia: null, manuale: "unità diversa da quella di vendita dell'articolo", nota: "piccole" });
    expect(none).toMatchObject({ tramoggia: null, manuale: "nessuna tramoggia attiva per questo articolo" });
  });

  it("la lampadina in Hub è accesa esattamente sulle righe che la porta assegna a una tramoggia", () => {
    const righe = buildHopperResponse(order).righe!;
    order.lines.forEach((l, i) => expect(hopperLit(l)).toBe(righe[i]!.tramoggia !== null));
  });

  it("cliente con ragione sociale e forma breve a parola intera", () => {
    expect(buildHopperResponse(order).cliente).toEqual({ ragione_sociale: "RIPOSATI GIOVANNI SRL", breve: "RIPOSATI GIOVANNI" });
    expect(shortCustomerName("TRATTORIA DEL BUON RICORDO DI ROSSI MARIO E FIGLI SNC")).toBe("TRATTORIA DEL BUON");
  });

  it("nessun ordine: risposta vuota chiara", () => {
    expect(buildHopperResponse(null)).toEqual({ ordine: null, messaggio: "Nessun ordine da preparare" });
  });
});

describe("tramogge: chiave", () => {
  it("ha il formato atteso e si legge solo dalle intestazioni", () => {
    const key = generateHopperKey();
    expect(key).toMatch(HOPPER_KEY_PATTERN);
    expect(readHopperKey(headers({ authorization: `Bearer ${key}` }))).toBe(key);
    expect(readHopperKey(headers({ "x-tramogge-key": key }))).toBe(key);
    expect(readHopperKey(headers({}))).toBeNull();
    expect(readHopperKey(headers({ authorization: "Bearer sbagliata" }))).toBeNull();
    expect(readHopperKey(headers({ authorization: `Basic ${key}` }))).toBeNull();
  });

  it("in tabella vanno solo prefisso, hash e sale: l'hash non contiene la chiave e cambia con il sale", async () => {
    const m = await newHopperKeyMaterial();
    expect(m.prefix).toBe(hopperKeyPrefix(m.key));
    expect(m.prefix).toHaveLength(16);
    expect(m.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(m.hash).not.toContain(m.key.slice(17));
    expect(await hashHopperKey(m.key, m.salt)).toBe(m.hash);
    expect(await hashHopperKey(m.key, "altro-sale")).not.toBe(m.hash);
    expect(await hashHopperKey(`${m.key}x`, m.salt)).not.toBe(m.hash);
    expect((await newHopperKeyMaterial()).key).not.toBe(m.key);
  });
});

describe("tramogge: ricerca articoli reali", () => {
  const articles = [
    { code: "1767", description: "PEPERONI IT" },
    { code: "0250", description: "LIMONI SPAGNA" },
    { code: null, description: null },
  ];
  it("trova per codice o descrizione senza distinguere maiuscole, anche con dati mancanti", () => {
    expect(searchArticles(articles, "limo").map((a) => a.code)).toEqual(["0250"]);
    expect(searchArticles(articles, "1767").map((a) => a.description)).toEqual(["PEPERONI IT"]);
    expect(searchArticles(articles, "")).toHaveLength(3);
  });
});

describe("tramogge: menu", () => {
  it("la voce è dopo Danea, solo Vendo e amministratore", () => {
    const i = NAV_ITEMS.findIndex((x) => x.key === "impostazioni.tramogge");
    expect(NAV_ITEMS[i - 1]?.key).toBe("impostazioni.gestionale");
    expect(NAV_ITEMS[i]).toMatchObject({ capability: "sells", roles: ["amministratore"], to: "/tramogge" });
  });
});
