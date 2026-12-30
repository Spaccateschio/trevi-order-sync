import { describe, expect, it } from "vitest";
import { preparationStage, preparationToComplete } from "./preparation";

type Order = Parameters<typeof preparationToComplete>[0];
const order = (over: Partial<Order>): Order => ({
  stage: "in_lavorazione",
  readyAt: null,
  hasDdt: false,
  assignedMemberId: null,
  lines: [],
  ...over,
});

describe("Scaricato da Danea = In preparazione", () => {
  it("un ordine scaricato da Danea e non ancora preso è in preparazione ma senza timbro «DA COMPLETARE»", () => {
    const downloaded = order({});
    expect(preparationStage(downloaded)).toBe("in_lavorazione");
    expect(preparationToComplete(downloaded)).toBe(false);
  });
  it("un ordine preso da un preparatore e non pronto resta «DA COMPLETARE»", () => {
    expect(preparationToComplete(order({ assignedMemberId: "m1" }))).toBe(true);
  });
  it("un ordine pronto non è mai «DA COMPLETARE»", () => {
    expect(preparationToComplete(order({ stage: "pronto", assignedMemberId: "m1" }))).toBe(false);
  });
});
