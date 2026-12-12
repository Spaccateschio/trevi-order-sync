import { describe, expect, it } from "vitest";

import { NAV_ITEMS } from "./navigation";
import {
  HOPPER_KEY_PATTERN,
  boardConnection,
  buildHopperCommandResponse,
  buildHopperResponse,
  buildStationPortResponse,
  hopperKeyPrefix,
  hopperFruitIcon,
  hopperLit,
  parseTestQuantity,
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

describe("tramogge: risposta della porta per postazione", () => {
  const station = { id: "s1", name: "Postazione 1", holder: "Mario Rossi" };
  const line = (code: string, boardCode: string | null, manualReason: string | null, pending: boolean) => ({
    itemId: code, code, description: `Articolo ${code}`, quantity: 2, unit: "kg", note: null,
    boardCode, hopperName: boardCode ? `Tramoggia ${boardCode}` : null, manualReason, pending,
  });
  const order = (firstPending: boolean) => ({
    id: "o1", number: "ORD-2026-00020", deliveryDate: "2026-12-04", legalName: "3 EMME ROMA SRL", displayName: null,
    assignment: "a-1", openedAt: "2026-12-04T07:10:00+00:00",
    lines: [line("0250", "T1", null, firstPending), line("0206", "T2", null, true), line("0104", null, "nessuna_tramoggia", true)],
  });
  const hoppers = (t1: boolean) => [{ boardCode: "T1", name: "Limoni", lit: t1 }, { boardCode: "T2", name: "Cipolle", lit: true }];

  it("senza ordine aperto: ordine null, lampadine spente, postazione presente", () => {
    const r = buildStationPortResponse({ station: { ...station, holder: null }, order: null, hoppers: hoppers(true) });
    expect(r.ordine).toBeNull();
    expect(r.messaggio).toBe("In attesa di un ordine");
    expect(r.postazione).toEqual({ id: "s1", nome: "Postazione 1", preparatore: null });
    expect(r.righe).toEqual([]);
    expect(r.tramogge.every((t) => !t.accesa)).toBe(true);
    expect(r.riepilogo).toEqual({ tramogge_da_preparare: 0, manuali_da_preparare: 0 });
  });

  it("con ordine aperto: campi di prima invariati, più assegnazione, da_preparare, tramogge e riepilogo", () => {
    const data = { station, order: order(true), hoppers: hoppers(true) };
    const r = buildStationPortResponse(data);
    const before = buildHopperResponse(data.order);
    expect(r.ordine).toEqual({ ...before.ordine, assegnazione: "a-1", aperto_alle: "2026-12-04T07:10:00+00:00" });
    expect(r.cliente).toEqual(before.cliente);
    expect(r.righe.map(({ da_preparare: _d, ...rest }) => rest)).toEqual(before.righe);
    expect(r.righe.map((x) => x.da_preparare)).toEqual([true, true, true]);
    expect(r.tramogge).toEqual([{ codice_scheda: "T1", nome: "Limoni", accesa: true }, { codice_scheda: "T2", nome: "Cipolle", accesa: true }]);
    expect(r.riepilogo).toEqual({ tramogge_da_preparare: 2, manuali_da_preparare: 1 });
    expect(JSON.stringify(r)).not.toMatch(/prezz|price|itemId/i);
  });

  it("dopo la conferma di un articolo: riga non più da preparare e lampadina spenta", () => {
    const r = buildStationPortResponse({ station, order: order(false), hoppers: hoppers(false) });
    expect(r.righe[0]?.da_preparare).toBe(false);
    expect(r.tramogge[0]).toEqual({ codice_scheda: "T1", nome: "Limoni", accesa: false });
    expect(r.riepilogo.tramogge_da_preparare).toBe(1);
    expect(r.ordine?.assegnazione).toBe("a-1");
  });

  it("chiave senza postazione: nessun ordine", () => {
    expect(buildStationPortResponse(null)).toMatchObject({ postazione: null, ordine: null, tramogge: [] });
  });

  const overview = {
    toPrepare: 3, inProgress: 1, preparedToday: 5,
    lastOrder: { id: "o9", number: "ORD-2026-00031", legalName: "RIPOSATI GIOVANNI SRL", displayName: null, receivedAt: "2026-12-04T07:20:11Z", receivedLocal: "2026-12-04T08:20:11" },
    serverNow: "2026-12-04T07:28:00Z", serverLocal: "2026-12-04T08:28:00",
  };

  it("in attesa: conteggi, ultimo ordine ricevuto e ora del server, lampadine spente", () => {
    const r = buildStationPortResponse({ station, order: null, hoppers: hoppers(true) }, overview);
    expect(r.ordine).toBeNull();
    expect(r.tramogge.every((t) => !t.accesa)).toBe(true);
    expect(r.ora_server).toBe("2026-12-04T07:28:00Z");
    expect(r.ora_locale).toBe("2026-12-04T08:28:00");
    expect(r.situazione).toEqual({
      ordini_da_preparare: 3, ordini_in_lavorazione: 1, ordini_preparati_oggi: 5,
      ultimo_ordine: { id: "o9", numero: "ORD-2026-00031", cliente: "RIPOSATI GIOVANNI SRL", cliente_breve: shortCustomerName("RIPOSATI GIOVANNI SRL", null), ricevuto_alle: "2026-12-04T07:20:11Z", ricevuto_locale: "2026-12-04T08:20:11" },
    });
  });

  it("con ordine aperto: la situazione si aggiunge senza cambiare nessun campo di prima", () => {
    const data = { station, order: order(true), hoppers: hoppers(true) };
    const { ora_server: _a, ora_locale: _b, situazione, ...rest } = buildStationPortResponse(data, overview);
    const { ora_server: _c, ora_locale: _d, situazione: none, ...before } = buildStationPortResponse(data);
    expect(rest).toEqual(before);
    expect(none).toBeNull();
    expect(situazione?.ordini_da_preparare).toBe(3);
  });

  it("nessun ordine mai ricevuto: ultimo_ordine null", () => {
    const r = buildStationPortResponse({ station, order: null, hoppers: [] }, { ...overview, toPrepare: 0, lastOrder: null });
    expect(r.situazione).toMatchObject({ ordini_da_preparare: 0, ultimo_ordine: null });
  });

  it("scheda collegata solo con una lettura recente", () => {
    const now = Date.parse("2026-12-04T07:00:00Z");
    expect(boardConnection(null, now).online).toBe(false);
    expect(boardConnection("2026-12-04T06:59:40Z", now)).toEqual({ online: true, label: "Scheda collegata" });
    expect(boardConnection("2026-12-04T06:55:00Z", now)).toEqual({ online: false, label: "Ultima lettura 5 min fa" });
  });
});

describe("banco di prova tramogge", () => {
  it("risponde null senza un comando non scaduto", () => {
    expect(buildHopperCommandResponse(null)).toEqual({ comando: null });
  });
  it("espone solo i campi previsti del comando", () => {
    const extra = { id: "c1", boardCode: "T1", name: "LIMONI ESTERI", quantity: 10, unit: "kg", durationMs: 5000, createdBy: "u1", companyId: "x" };
    expect(buildHopperCommandResponse(extra)).toEqual({
      comando: { id: "c1", codice_scheda: "T1", nome: "LIMONI ESTERI", quantita: 10, unita: "kg", durata_ms: 5000 },
    });
  });
  it("accetta quantità con virgola e rifiuta zero o testo", () => {
    expect(parseTestQuantity("2,5")).toBe(2.5);
    expect(parseTestQuantity("10")).toBe(10);
    expect(parseTestQuantity("0")).toBeNull();
    expect(parseTestQuantity("abc")).toBeNull();
  });
  it("sceglie l'icona dal nome e una generica se non riconosciuto", () => {
    expect(hopperFruitIcon("LIMONI ESTERI", "LIMONI SPAGNA")).toBe("🍋");
    expect(hopperFruitIcon("T9", "FINOCCHI")).toBe("📦");
  });
});
