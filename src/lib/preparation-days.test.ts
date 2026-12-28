import { describe, expect, it } from "vitest";

import {
  preparationCardDay,
  preparationDayGroups,
  preparationDaySummary,
  preparationDeliveryLine,
  preparationFutureTag,
  preparationIsFuture,
  preparationToday,
} from "./preparation-days";

const TODAY = "2026-12-28"; // lunedì
const order = (number: string, deliveryDate: string | null, timeFrom: string | null = null, ready = false) => ({
  number,
  deliveryDate,
  timeFrom,
  timeTo: null,
  stage: ready ? ("pronto" as const) : ("da_preparare" as const),
  hasDdt: false,
  assignedMemberId: null,
  readyAt: ready ? "2026-12-28T06:00:00Z" : null,
  lines: [],
  status: "inviato",
});

describe("Preparazione divisa per giorno", () => {
  it("«Oggi» segue il fuso dell'azienda, non quello del telefono", () => {
    expect(preparationToday(new Date("2026-12-28T22:30:00Z"))).toBe("2026-12-28");
    expect(preparationToday(new Date("2026-12-28T23:30:00Z"))).toBe("2026-12-29");
    expect(preparationToday(new Date("2026-06-30T22:30:00Z"))).toBe("2026-07-01");
  });
  it("titoli nell'ordine: In ritardo, Oggi, Senza data, Domani, poi i giorni successivi; dentro ogni giorno per orario", () => {
    const groups = preparationDayGroups(
      [
        order("F", "2026-12-31", "08:00:00"),
        order("D", "2026-12-29", "09:00:00"),
        order("B2", "2026-12-28", "10:00:00"),
        order("N", null),
        order("B1", "2026-12-28", "07:30:00"),
        order("B3", "2026-12-28"),
        order("A", "2026-12-24", "07:00:00"),
        order("E", "2026-12-30", "06:00:00"),
        order("C", "2026-12-29", "06:00:00"),
      ],
      TODAY,
    );
    expect(groups.map((g) => g.label)).toEqual(["In ritardo", "Oggi", "Senza data", "Domani", "Mercoledì 30/12", "Giovedì 31/12"]);
    expect(groups.map((g) => g.orders.map((o) => o.number).join(","))).toEqual(["A", "B1,B2,B3", "N", "C,D", "E", "F"]);
  });
  it("un ordine già pronto di un giorno passato non è «In ritardo»", () => {
    const groups = preparationDayGroups([order("P", "2026-12-24", null, true), order("L", "2026-12-24")], TODAY);
    expect(groups.map((g) => [g.label, g.orders.length])).toEqual([["In ritardo", 1], ["Giorni passati", 1]]);
  });
  it("riga in alto: «In ritardo» solo se ce ne sono, i pronti non contano", () => {
    const base = [order("1", "2026-12-28"), order("2", "2026-12-28"), order("3", "2026-12-29"), order("4", "2027-01-02"), order("5", "2026-12-28", null, true), order("6", null)];
    expect(preparationDaySummary(base, TODAY)).toBe("Oggi 2 · Domani 1 · Dopo 1");
    expect(preparationDaySummary([...base, order("7", "2026-12-20")], TODAY)).toBe("In ritardo 1 · Oggi 2 · Domani 1 · Dopo 1");
  });
  it("card: giorno leggibile ed etichetta evidente solo per i giorni futuri", () => {
    expect(preparationCardDay(order("1", "2026-12-28", "07:30:00"), TODAY)).toBe("Oggi · 07:30");
    expect(preparationCardDay(order("1", "2026-12-29"), TODAY)).toBe("Domani");
    expect(preparationCardDay(order("1", "2026-12-30", "06:00:00"), TODAY)).toBe("Mercoledì 30/12 · 06:00");
    expect(preparationCardDay(order("1", null), TODAY)).toBe("Senza data");
    expect(preparationFutureTag(order("1", "2026-12-29"), TODAY)).toBe("Per domani");
    expect(preparationFutureTag(order("1", "2026-12-30"), TODAY)).toBe("Per mercoledì 30/12");
    expect(preparationFutureTag(order("1", "2026-12-28"), TODAY)).toBeNull();
    expect(preparationFutureTag(order("1", "2026-12-20"), TODAY)).toBeNull();
    expect(preparationFutureTag(order("1", null), TODAY)).toBeNull();
  });
  it("solo un ordine con consegna dopo oggi è futuro: oggi, in ritardo e senza data si prendono aprendo", () => {
    expect(preparationIsFuture(order("1", "2026-12-29"), TODAY)).toBe(true);
    expect(preparationIsFuture(order("1", "2026-12-28"), TODAY)).toBe(false);
    expect(preparationIsFuture(order("1", "2026-12-27"), TODAY)).toBe(false);
    expect(preparationIsFuture(order("1", null), TODAY)).toBe(false);
  });
  it("dettaglio e stampa: giorno in italiano con data intera", () => {
    expect(preparationDeliveryLine({ deliveryDate: "2026-12-30", timeFrom: "07:30:00", timeTo: "08:00:00" })).toBe("Mercoledì 30/12/2026 · 07:30–08:00");
    expect(preparationDeliveryLine({ deliveryDate: "2026-12-29", timeFrom: null, timeTo: null }, TODAY)).toBe("Domani · Martedì 29/12/2026 · Orario non indicato");
    expect(preparationDeliveryLine({ deliveryDate: null, timeFrom: null, timeTo: null })).toBe("Data non indicata · Orario non indicato");
  });
});
