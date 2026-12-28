import { describe, expect, it } from "vitest";

import { preparationWeighButtons } from "./preparation";
import { parseScaleBody, readScaleKey, scaleLive, scaleReadingFrom, type ScaleReading } from "./scales";

const reading = (over: Partial<ScaleReading> = {}): ScaleReading => ({ status: "ok", weightKg: 6.48, kind: "lordo", stable: true, receivedAt: "2026-12-28T08:00:00Z", ageSeconds: 1, ...over });

describe("bilance vere", () => {
  it("«Usa peso» si accende solo con peso fermo, maggiore di zero, ok e aggiornato da meno di 12 secondi", () => {
    expect(scaleLive(reading())).toMatchObject({ usable: true, connected: true, label: "Fermo", weightKg: 6.48 });
    expect(scaleLive(reading({ stable: false }))).toMatchObject({ usable: false, label: "In movimento" });
    expect(scaleLive(reading({ weightKg: 0 }))).toMatchObject({ usable: false, label: "Peso a zero" });
    expect(scaleLive(reading({ ageSeconds: 11.9 })).usable).toBe(true);
    expect(scaleLive(reading({ ageSeconds: 12 }))).toMatchObject({ usable: false, connected: false, label: "Peso non aggiornato" });
    expect(scaleLive(reading({ status: "sovraccarico", weightKg: null }))).toMatchObject({ usable: false, label: "Sovraccarico" });
    expect(scaleLive(reading({ status: "sottocarico", weightKg: null }))).toMatchObject({ usable: false, label: "Sottocarico" });
  });
  it("senza lettura o con bilancia staccata: «Bilancia non collegata», mai utilizzabile", () => {
    expect(scaleLive(null)).toMatchObject({ usable: false, connected: false, label: "Bilancia non collegata" });
    expect(scaleLive(reading({ status: "non_collegata", weightKg: null }))).toMatchObject({ usable: false, connected: false, label: "Bilancia non collegata" });
    expect(scaleReadingFrom({ status: "boh" })).toBeNull();
    expect(scaleLive(scaleReadingFrom({ status: "ok", weightKg: 2, stable: true, kind: "netto" })).usable).toBe(false);
  });
  it("la porta accetta solo il formato concordato", () => {
    expect(parseScaleBody({ stato: "ok", peso_kg: 6.48, tipo: "lordo", stabile: true })).toEqual({ ok: true, value: { status: "ok", weightKg: 6.48, kind: "lordo", stable: true } });
    expect(parseScaleBody({ stato: "sovraccarico", peso_kg: 99, tipo: "netto", stabile: false })).toEqual({ ok: true, value: { status: "sovraccarico", weightKg: null, kind: "netto", stable: false } });
    expect(parseScaleBody({ stato: "non_collegata", peso_kg: null, tipo: "lordo", stabile: false }).ok).toBe(true);
    expect(parseScaleBody({ stato: "ok", peso_kg: null, tipo: "lordo", stabile: true }).ok).toBe(false);
    expect(parseScaleBody({ stato: "ok", peso_kg: -1, tipo: "lordo", stabile: true }).ok).toBe(false);
    expect(parseScaleBody({ stato: "ok", peso_kg: 10000, tipo: "lordo", stabile: true }).ok).toBe(false);
    expect(parseScaleBody({ stato: "ok", peso_kg: "6", tipo: "lordo", stabile: true }).ok).toBe(false);
    expect(parseScaleBody({ stato: "ok", peso_kg: 6, tipo: "tara", stabile: true }).ok).toBe(false);
    expect(parseScaleBody({ stato: "ok", peso_kg: 6, tipo: "lordo", stabile: true, azienda: "x" }).ok).toBe(false);
    expect(parseScaleBody(null).ok).toBe(false);
  });
  it("la chiave si legge solo da «Authorization: Bearer»", () => {
    const key = `bil_${"a".repeat(12)}_${"B".repeat(40)}`;
    const headers = (h: Record<string, string>) => ({ get: (n: string) => h[n] ?? null });
    expect(readScaleKey(headers({ authorization: `Bearer ${key}` }))).toBe(key);
    expect(readScaleKey(headers({ "x-tramogge-key": key }))).toBeNull();
    expect(readScaleKey(headers({ authorization: `Bearer trm_${"a".repeat(12)}_${"B".repeat(40)}` }))).toBeNull();
  });
  it("una bilancia vera compare solo con una chiave valida, anche sul sito pubblicato; quelle di prova solo in anteprima", () => {
    const scales = [
      { id: "r1", name: "Bizerba 1", isTest: false, hasKey: true },
      { id: "r2", name: "Senza chiave", isTest: false, hasKey: false },
      { id: "t1", name: "Bil. prova", isTest: true },
    ];
    const hoppers = [{ id: "h1", name: "Tram.1", productId: "p1" }];
    expect(preparationWeighButtons({ scales, hoppers, productId: null, simulated: false }).map((b) => [b.name, b.live])).toEqual([["Bizerba 1", true]]);
    expect(preparationWeighButtons({ scales, hoppers, productId: null, simulated: true }).map((b) => [b.name, b.live])).toEqual([["Bizerba 1", true], ["Bil. prova", false], ["Tram.1", false]]);
  });
});

import { preparationTareSlots } from "./preparation";
import { scaleButtonState, scaleTapOutcome } from "./scales";

describe("bilance e tare con un solo tocco", () => {
  const live = (over: Partial<ScaleReading> = {}) => scaleLive(reading(over));
  it("un tocco prende il peso solo se è fermo, maggiore di zero e recente", () => {
    expect(scaleTapOutcome(live(), null)).toEqual({ kind: "use" });
    expect(scaleTapOutcome(live({ weightKg: 0 }), null)).toEqual({ kind: "refuse", reason: "Peso a zero" });
    expect(scaleTapOutcome(live({ ageSeconds: 30 }), null)).toEqual({ kind: "refuse", reason: "Non aggiornato" });
    expect(scaleTapOutcome(scaleLive(null), null)).toEqual({ kind: "refuse", reason: "Non collegata" });
    expect(scaleTapOutcome(live({ status: "sovraccarico", weightKg: null }), null)).toEqual({ kind: "refuse", reason: "Sovraccarico" });
  });
  it("in movimento: aspetta fino a 5 secondi, poi rinuncia senza cambiare il numero", () => {
    const moving = live({ stable: false });
    expect(scaleTapOutcome(moving, null)).toEqual({ kind: "wait" });
    expect(scaleTapOutcome(moving, 4900)).toEqual({ kind: "wait" });
    expect(scaleTapOutcome(moving, 5000)).toEqual({ kind: "refuse", reason: "Non si è fermata" });
    expect(scaleTapOutcome(live(), 3000)).toEqual({ kind: "use" });
    expect(scaleTapOutcome(scaleLive(null), 1000)).toEqual({ kind: "refuse", reason: "Non collegata" });
  });
  it("sul pulsante: Fermo, In movimento, Non collegata", () => {
    expect(scaleButtonState(live())).toBe("Fermo");
    expect(scaleButtonState(live({ stable: false }))).toBe("In movimento");
    expect(scaleButtonState(scaleLive(null))).toBe("Non collegata");
  });
  const tares = ["A", "B", "C", "D", "E"].map((n) => ({ id: n, name: n, weightKg: 0.5 }));
  it("colonna tare: prima l'abituale del prodotto, poi l'ordine delle Impostazioni", () => {
    expect(preparationTareSlots(tares, null, null).map((t) => t.id)).toEqual(["A", "B"]);
    expect(preparationTareSlots(tares, "C", null).map((t) => t.id)).toEqual(["C", "A"]);
    expect(preparationTareSlots([], null, null)).toEqual([]);
    expect(preparationTareSlots(tares.slice(0, 1), null, null).map((t) => t.id)).toEqual(["A"]);
  });
  it("una tara scelta da «Altre…» prende il posto della seconda", () => {
    expect(preparationTareSlots(tares, null, "E").map((t) => t.id)).toEqual(["A", "E"]);
    expect(preparationTareSlots(tares, "C", "E").map((t) => t.id)).toEqual(["C", "E"]);
    expect(preparationTareSlots(tares, null, "B").map((t) => t.id)).toEqual(["A", "B"]);
    expect(preparationTareSlots(tares, null, "A").map((t) => t.id)).toEqual(["A", "B"]);
  });
});
