import { describe, expect, it, vi } from "vitest";
import { entryCartReviewLines, shoppingCardQuantityLocked, bulkB2bSupplierNames, bulkUnsentB2bSupplierIds, clearEntryCartDraft, confirmedLinesWithoutDrafts, entryCartLinesBySupplier, entryCartMetrics, entryCartStorageKey, readEntryCartDraft, saveEntryCartInGroups, writeEntryCartDraft } from "./local-entry-cart";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

describe("bozza locale del carrello", () => {
  it("separa utente, azienda, area e lista/conteggio", () => {
    const key = entryCartStorageKey({ userId: "u1", companyId: "c1", area: "lista", referenceId: "l1" });
    expect(key).toBe("efficio-entry-cart:v1:u1:c1:lista:l1");
    expect(key).not.toBe(entryCartStorageKey({ userId: "u1", companyId: "c1", area: "inventario", referenceId: "l1" }));
  });

  it("scarta la bozza e cancella la copia locale prima di continuare", () => {
    const storage = memoryStorage();
    expect(writeEntryCartDraft(storage, "k", { drafts: { a: "2" } })).toBe(true);
    expect(readEntryCartDraft(storage, "k", (value) => {
      if (!value || typeof value !== "object" || !("drafts" in value)) return null;
      return value as { drafts: Record<string, string> };
    })).toEqual({ drafts: { a: "2" } });
    clearEntryCartDraft(storage, "k");
    expect(readEntryCartDraft(storage, "k", () => ({}))).toBeNull();
  });

  it("conta prodotti e fornitori senza doppioni", () => {
    expect(entryCartMetrics([
      { id: "a", productId: "p1", supplierNames: ["F1", "F2"] },
      { id: "b", productId: "p1", supplierNames: ["F1"] },
      { id: "c", productId: "p2" },
    ])).toEqual({ products: 2, suppliers: 2 });
  });

  it("divide il riepilogo per fornitore e ripete solo le righe con più fornitori", () => {
    const groups = entryCartLinesBySupplier([
      { id: "basilico", supplierNames: ["trevi srl"] },
      { id: "aglio", supplierNames: ["Cartoleria Viva", "trevi srl"] },
      { id: "uva", supplierNames: [], noSupplierReason: "nessun fornitore collegato" },
    ]);
    expect(groups.map((group) => [group.supplier, group.lines.map((line) => line.id)])).toEqual([
      ["Cartoleria Viva", ["aglio"]],
      ["Senza fornitore — nessun fornitore collegato", ["uva"]],
      ["trevi srl", ["basilico", "aglio"]],
    ]);
  });

  it("include nell'invio multiplo soltanto i fornitori B2B", () => {
    const groups = [{ supplier: "Caffetteria Bianco&Nero" }, { supplier: "Cartoleria Viva" }, { supplier: "trevi srl" }];
    expect(bulkB2bSupplierNames(groups, new Set(["trevi srl"]))).toEqual(["trevi srl"]);
  });

  it("nell'invio multiplo reale esclude non B2B e ordini già inviati", () => {
    expect(bulkUnsentB2bSupplierIds([
      { supplierId: "b2b-da-inviare", isB2b: true, sentAt: null },
      { supplierId: "esterno-da-inviare", isB2b: false, sentAt: null },
      { supplierId: "b2b-gia-inviato", isB2b: true, sentAt: "2026-11-23T06:00:00Z" },
    ])).toEqual(["b2b-da-inviare"]);
  });

  it("mostra i confermati e sposta nelle bozze solo la riga modificata", () => {
    const confirmed = [
      { id: "list:a", productId: "a", supplierNames: ["Fornitore 1"] },
      { id: "list:b", productId: "b", supplierNames: ["Fornitore 2"] },
    ];
    expect(confirmedLinesWithoutDrafts(confirmed, [{ id: "list:a" }])).toEqual([confirmed[1]]);
    expect(entryCartMetrics(confirmed)).toEqual({ products: 2, suppliers: 2 });
  });
});

describe("salvataggio finale a gruppi paralleli", () => {
  it("continua dopo un rifiuto e conserva l'errore della sola riga", async () => {
    const progress: number[] = [];
    const errors = await saveEntryCartInGroups({
      lines: [{ id: "a" }, { id: "b" }, { id: "c" }],
      keyOf: (line) => line.id,
      groupSize: 2,
      worker: async (line) => { if (line.id === "b") throw new Error("Riga rifiutata"); },
      onProgress: (done) => progress.push(done),
    });
    expect(errors).toEqual({ b: "Riga rifiutata" });
    expect(progress).toEqual([0, 1, 2, 3]);
  });

  it("non supera il numero di richieste parallele del gruppo", async () => {
    let running = 0;
    let maximum = 0;
    const release: (() => void)[] = [];
    const pending = saveEntryCartInGroups({
      lines: [1, 2, 3, 4], keyOf: String, groupSize: 2,
      worker: async () => { running += 1; maximum = Math.max(maximum, running); await new Promise<void>((resolve) => release.push(() => { running -= 1; resolve(); })); },
    });
    await vi.waitFor(() => expect(release).toHaveLength(2));
    release.forEach((resolve) => resolve());
    await vi.waitFor(() => expect(release).toHaveLength(4));
    release.slice(2).forEach((resolve) => resolve());
    await pending;
    expect(maximum).toBe(2);
  });
});

describe("card modificabili fino all'ordine", () => {
  it("una quantità confermata ma non ancora in ordine resta modificabile", () => {
    expect(shoppingCardQuantityLocked({ lockedAt: "2026-11-23T08:00:00Z", orderState: "da_ordinare", unlocked: false })).toBe(false);
  });
  it("si blocca quando il prodotto è in un ordine", () => {
    expect(shoppingCardQuantityLocked({ lockedAt: "2026-11-23T08:00:00Z", orderState: "ordinato", unlocked: false })).toBe(true);
    expect(shoppingCardQuantityLocked({ lockedAt: "2026-11-23T08:00:00Z", orderState: "in_parte", unlocked: false })).toBe(true);
  });
  it("Cosa confermi mostra nuove e salvate non ordinate, senza doppioni", () => {
    const drafts = [{ id: "list:a" }];
    const confirmed = [{ id: "list:a" }, { id: "list:b" }, { id: "list:c", ordered: true }];
    expect(entryCartReviewLines(drafts, confirmed).map((line) => line.id)).toEqual(["list:a", "list:b"]);
  });
});

describe("carrello: solo da inviare, nell'ordine di aggiunta", () => {
  it("una riga già in un ordine inviato non conta nel carrello", async () => {
    const { cartKeepsSavedRow } = await import("./local-entry-cart");
    expect(cartKeepsSavedRow({ decidedQuantity: 8, excluded: false, orderSent: true })).toBe(false);
    expect(cartKeepsSavedRow({ decidedQuantity: 8, excluded: false, orderSent: false })).toBe(true);
    expect(cartKeepsSavedRow({ decidedQuantity: null, excluded: false, orderSent: false })).toBe(false);
    expect(cartKeepsSavedRow({ decidedQuantity: 3, excluded: true, orderSent: false })).toBe(false);
  });

  it("il primo aggiunto sta in alto e cambiare solo la quantità non sposta la riga", async () => {
    const { syncCartAddedAt, sortCartByAdded } = await import("./local-entry-cart");
    const first = syncCartAddedAt({}, ["list:b"], 1000);
    const second = syncCartAddedAt(first, ["list:a", "list:b"], 2000);
    // «a» precede «b» nella lista ma è stato aggiunto dopo: resta sotto.
    const lines = [{ id: "list:a", addedAt: second["list:a"] ?? null }, { id: "list:b", addedAt: second["list:b"] ?? null }];
    expect(sortCartByAdded(lines).map((line) => line.id)).toEqual(["list:b", "list:a"]);
    // Stesse righe, quantità diversa: stesso oggetto, nessun nuovo momento.
    expect(syncCartAddedAt(second, ["list:a", "list:b"], 9000)).toBe(second);
  });

  it("una riga svuotata esce e, se torna, si accoda in fondo", async () => {
    const { syncCartAddedAt } = await import("./local-entry-cart");
    const both = syncCartAddedAt(syncCartAddedAt({}, ["x"], 10), ["x", "y"], 20);
    const emptied = syncCartAddedAt(both, ["y"], 30);
    expect(emptied).toEqual({ y: both["y"] });
    const back = syncCartAddedAt(emptied, ["y", "x"], 40);
    expect(back["x"]!).toBeGreaterThan(back["y"]!);
  });

  it("le righe salvate prima di questo dato restano in testa, nell'ordine di lista", async () => {
    const { sortCartByAdded } = await import("./local-entry-cart");
    expect(sortCartByAdded([{ id: "nuova", addedAt: 5 }, { id: "vecchia1", addedAt: null }, { id: "vecchia2" }]).map((line) => line.id)).toEqual(["vecchia1", "vecchia2", "nuova"]);
  });

  it("i tasti − e + non scendono sotto zero", async () => {
    const { stepCartQuantity } = await import("./local-entry-cart");
    expect(stepCartQuantity(null, 1)).toBe(1);
    expect(stepCartQuantity(2.5, 1)).toBe(3.5);
    expect(stepCartQuantity(0.5, -1)).toBe(0);
  });

  it("ordina il carrello in ordine alfabetico solo quando viene scelto", async () => {
    const { sortCartLines } = await import("./local-entry-cart");
    const lines = [{ label: "Zucchine", addedAt: 1 }, { label: "aglio", addedAt: 2 }, { label: "Èrbe", addedAt: 3 }];
    expect(sortCartLines(lines, "aggiunta").map((line) => line.label)).toEqual(["Zucchine", "aglio", "Èrbe"]);
    expect(sortCartLines(lines, "alfabetico").map((line) => line.label)).toEqual(["aglio", "Èrbe", "Zucchine"]);
  });
});
