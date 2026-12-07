import { describe, expect, it } from "vitest";

import { planOrderCheck, proposeChoices, type CheckChoices, type CheckDdtLine, type CheckOrderLine } from "./order-check-logic";

const order: CheckOrderLine[] = [
  { id: "o1", code: "0964", name: "POMODORI RISO", qty: 2, um: "cassa" },
  { id: "o2", code: "1696", name: "INSALATA IN BUSTA", qty: 2, um: "confezione" },
  { id: "o3", code: "0246", name: "BASILICO", qty: 2, um: "mazzo" },
];
const ddt: CheckDdtLine[] = [
  { id: "d1", code: "0246", name: "BASILICO", qty: 2, um: "mazzo" },
  { id: "d2", code: "1696", name: "INSALATA IN BUSTA", qty: 2, um: "confezione" },
  { id: "d3", code: "0964", name: "POMODORI RISO", qty: 15.3, um: "kg" },
  { id: "d4", code: "1763", name: "FRAGOLE 250GR", qty: 2, um: "vaschetta" },
];

describe("Ordine da controllare: «Chiudi il resto»", () => {
  it("propone solo gli abbinamenti certi; l'articolo non ordinato resta da decidere", () => {
    const choices = proposeChoices(ddt, order);
    expect(choices["d1"]).toEqual({ kind: "match", orderLineId: "o3" });
    expect(choices["d4"]).toBeNull();
    expect(planOrderCheck(ddt, order, choices).canClose).toBe(false);
  });

  it("l'articolo in più resta fuori dal carico e viene segnalato; le righe ordinate si chiudono", () => {
    const plan = planOrderCheck(ddt, order, { ...proposeChoices(ddt, order), d4: { kind: "extra" } });
    expect(plan.canClose).toBe(true);
    expect(plan.toLoad.map((l) => l.order.id).sort()).toEqual(["o1", "o2", "o3"]);
    expect(plan.extras.map((l) => l.name)).toEqual(["FRAGOLE 250GR"]);
    expect(plan.notDelivered).toEqual([]);
  });

  it("un codice diverso si abbina a mano; la stessa riga dell'ordine non si usa due volte", () => {
    const renamed = ddt.map((l) => (l.id === "d3" ? { ...l, code: "0965" } : l));
    const base: CheckChoices = { ...proposeChoices(renamed, order), d4: { kind: "extra" } };
    expect(base["d3"]).toBeNull();
    expect(planOrderCheck(renamed, order, { ...base, d3: { kind: "match", orderLineId: "o1" } }).canClose).toBe(true);
    const twice = planOrderCheck(renamed, order, { ...base, d3: { kind: "match", orderLineId: "o2" } });
    expect(twice.canClose).toBe(false);
    expect(twice.conflicts.map((o) => o.id)).toEqual(["o2"]);
    expect(twice.notDelivered.map((o) => o.id)).toEqual(["o1"]);
  });

  it("codice doppio nel DDT: nessuna proposta automatica", () => {
    const doubled = [...ddt, { id: "d5", code: "0246", name: "BASILICO", qty: 1, um: "mazzo" }];
    const choices = proposeChoices(doubled, order);
    expect(choices["d1"]).toBeNull();
    expect(choices["d5"]).toBeNull();
  });
});
