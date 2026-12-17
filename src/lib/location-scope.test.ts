import { describe, expect, test } from "vitest";

import { COMPACT_GRID_CLASS, newerDensityChoice, resolveDensity, withoutPriceFields } from "./display-density";
import { deliverToLabel, destinationOptions, destinationTotal, productIdsInLocations, rowsInScope, scopedLocationIds } from "./location-scope";
import { EXAMPLE_DESTINATIONS, EXAMPLE_DOCUMENT_PLACE, daneaDocuments } from "./sites-preview";

const locations = [
  { id: "mag", name: "Magazzino principale", destination_address_id: null },
  { id: "bar", name: "Bar", destination_address_id: "manthia" },
  { id: "rist", name: "Ristorante", destination_address_id: "manthia" },
  { id: "frigo", name: "Frigo 1", destination_address_id: "manthia" },
  { id: "cucina", name: "Cucina albergo", destination_address_id: "albergo" },
];
const habitual = [
  { product_id: "zucchine", location_id: "frigo" },
  { product_id: "zucchine", location_id: "rist" },
  { product_id: "limoni", location_id: "bar" },
  { product_id: "mele", location_id: "cucina" },
];
const names = new Map([["manthia", "Al Manthia"], ["albergo", "Albergo Trevi"]]);

describe("destinazione → luoghi → prodotti", () => {
  test("luoghi senza destinazione: nessuna destinazione proposta e nessun limite, come oggi", () => {
    expect(destinationOptions([{ id: "mag", name: "Magazzino" }], names)).toEqual([]);
    expect(scopedLocationIds(locations, null, null)).toBeNull();
    const rows = [{ product_id: "a", location_id: "mag" }];
    expect(rowsInScope(rows, null, null)).toBe(rows);
  });

  test("destinazioni in ordine alfabetico con i loro luoghi", () => {
    expect(destinationOptions(locations, names)).toEqual([
      { id: "manthia", name: "Al Manthia", locationIds: ["bar", "rist", "frigo"] },
      { id: "albergo", name: "Albergo Trevi", locationIds: ["cucina"] },
    ]);
  });

  test("filtro Destinazione e luoghi assegnati si sommano", () => {
    expect([...scopedLocationIds(locations, null, "manthia")!]).toEqual(["bar", "rist", "frigo"]);
    expect([...scopedLocationIds(locations, ["bar"], null)!]).toEqual(["bar"]);
    expect([...scopedLocationIds(locations, ["bar", "cucina"], "manthia")!]).toEqual(["bar"]);
    expect([...scopedLocationIds(locations, ["cucina"], "manthia")!]).toEqual([]);
  });

  test("prodotti di un luogo: Bar vede i limoni, Ristorante le zucchine", () => {
    expect([...productIdsInLocations(habitual, new Set(["bar"]))]).toEqual(["limoni"]);
    expect([...productIdsInLocations(habitual, new Set(["rist"]))]).toEqual(["zucchine"]);
    expect([...productIdsInLocations(habitual, new Set(["bar", "rist", "frigo"]))].sort()).toEqual(["limoni", "zucchine"]);
  });

  test("righe visibili: solo luoghi e prodotti ammessi; una riga senza zona scelta resta", () => {
    const rows = [
      { product_id: "limoni", location_id: "bar" },
      { product_id: "limoni", location_id: "cucina" },
      { product_id: "mele", location_id: "bar" },
      { product_id: "limoni", location_id: "" },
    ];
    expect(rowsInScope(rows, new Set(["bar"]), new Set(["limoni"]))).toEqual([rows[0], rows[3]]);
    expect(rowsInScope(rows, new Set(["bar"]), null)).toEqual([rows[0], rows[2], rows[3]]);
  });

  test("totale per destinazione: somma dei suoi luoghi, un luogo non contato non vale zero", () => {
    const counts = [
      { location_id: "frigo", quantity: 3, unit: "kg" },
      { location_id: "rist", quantity: 2.5, unit: "kg" },
      { location_id: "bar", quantity: null, unit: null },
      { location_id: "cucina", quantity: 10, unit: "kg" },
    ];
    expect(destinationTotal(counts, new Set(["bar", "rist", "frigo"]))).toEqual({ total: 5.5, unit: "kg", counted: 2, places: 3, reason: "ok" });
    expect(destinationTotal([{ location_id: "bar", quantity: null, unit: null }], new Set(["bar"])).total).toBeNull();
    expect(destinationTotal([{ location_id: "bar", quantity: 1, unit: "kg" }, { location_id: "rist", quantity: 1, unit: "cs" }], new Set(["bar", "rist"])).reason).toBe("um_diverse");
  });
});

describe("«Porta in» per documento", () => {
  test("un luogo per documento; senza luogo nessuna riga", () => {
    expect(deliverToLabel("Ristorante", "Al Manthia")).toBe("Porta in: Ristorante · Al Manthia");
    expect(deliverToLabel("Bar")).toBe("Porta in: Bar");
    expect(deliverToLabel(null, "Al Manthia")).toBeNull();
    expect(deliverToLabel("  ")).toBeNull();
  });

  test("il luogo non entra nei campi del documento Danea e la sede non ne ha uno", () => {
    const lines = EXAMPLE_DESTINATIONS.map((d) => ({ product: "Zucchine", quantity: 1, unit: "kg", destinationId: d.id }));
    const outcome = daneaDocuments(lines, EXAMPLE_DESTINATIONS);
    expect(outcome.documents).toHaveLength(4);
    for (const document of outcome.documents) {
      const place = EXAMPLE_DOCUMENT_PLACE[document.destinationId];
      if (place) expect(JSON.stringify(document.fields)).not.toContain(place);
    }
    expect(EXAMPLE_DOCUMENT_PLACE["sede"]).toBeUndefined();
  });
});

describe("densità delle card", () => {
  test("pagine vere: Normale finché l'utente non sceglie; spazio del locale: Compatta", () => {
    expect(resolveDensity(null)).toBe("normal");
    expect(resolveDensity(undefined, "compact")).toBe("compact");
    expect(resolveDensity("qualcosa", "compact")).toBe("compact");
  });

  test("la scelta dell'utente vince sul predefinito, in entrambi i posti", () => {
    expect(resolveDensity("normal", "compact")).toBe("normal");
    expect(resolveDensity("compact", "normal")).toBe("compact");
  });

  test("tra dispositivo e account vince la scelta più recente", () => {
    expect(newerDensityChoice({ density: "compact", at: 20 }, { density: "normal", at: 10 })).toBe("compact");
    expect(newerDensityChoice({ density: "compact", at: 5 }, { density: "normal", at: 10 })).toBe("normal");
    expect(newerDensityChoice({ density: null, at: 0 }, null)).toBeNull();
    expect(newerDensityChoice({ density: "compact", at: 1 }, { density: "boh", at: 99 })).toBe("compact");
  });

  test("griglia compatta: 1, 2 e 3 colonne", () => {
    expect(COMPACT_GRID_CLASS).toContain("grid-cols-1");
    expect(COMPACT_GRID_CLASS).toContain("grid-cols-2");
    expect(COMPACT_GRID_CLASS).toContain("grid-cols-3");
  });

  test("prezzi spenti: la voce del prezzo sparisce dal menu, le altre restano", () => {
    const fields = [["photo", "Foto"], ["price", "Prezzo acquisto"], ["quick", "Tasti rapidi"]] as const;
    expect(withoutPriceFields(fields, true, ["price"]).map(([key]) => key)).toEqual(["photo", "quick"]);
    expect(withoutPriceFields(fields, false, ["price"]).map(([key]) => key)).toEqual(["photo", "price", "quick"]);
  });
});
