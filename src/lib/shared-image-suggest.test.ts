import { describe, expect, it } from "vitest";
import { cleanSuggestion, taxonomyLines } from "./shared-image-suggest";

describe("Proposta dal riconoscimento della foto", () => {
  it("elenca settore, categoria e sottocategoria come percorso completo", () => {
    const rows = [{ id: "s", name: "Alimentari", parentId: null }, { id: "c", name: "Frutta e verdura", parentId: "s" }, { id: "u", name: "Insalata", parentId: "c" }, { id: "p", name: "Pesce", parentId: "s" }];
    expect(taxonomyLines(rows)).toEqual(["Alimentari > Frutta e verdura > Insalata", "Alimentari > Pesce"]);
  });
  it("limita il nome a 60 caratteri e i tag a 10 senza doppioni", () => {
    const tags = ["Scarola", "scarola", " ", ...Array.from({ length: 14 }, (_, i) => `tag${i}`)];
    const result = cleanSuggestion(JSON.stringify({ name: ` ${"a".repeat(80)} `, sector: "Alimentari", category: "Frutta e verdura", subcategory: "", tags }));
    expect(result?.name).toHaveLength(60);
    expect(result?.tags).toHaveLength(10);
    expect(result?.tags.slice(0, 2)).toEqual(["Scarola", "tag0"]);
  });
  it("non propone nulla da una risposta non leggibile", () => {
    expect(cleanSuggestion("non json")).toBeNull();
    expect(cleanSuggestion(JSON.stringify({ name: "Scarola" }))).toBeNull();
  });
});
