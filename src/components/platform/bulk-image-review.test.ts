import { describe, expect, it } from "vitest";
import { BULK_DEMO_GALLERY_NAMES as GALLERY, BULK_DEMO_TAXONOMY as TAXONOMY, bulkStatus, draftFromFile, nameFromFileName, similarGalleryName } from "./bulk-image-review";

describe("caricamento massivo: proposte dal nome del file", () => {
  it("ricava il nome togliendo codice, estensione e provenienza", () => {
    expect(nameFromFileName("0102_-_SEDANO_IT.webp")).toBe("Sedano");
    expect(nameFromFileName("0087_-_RADICCHIO_TONDO_ROSSO_IT.webp")).toBe("Radicchio Tondo Rosso");
    expect(nameFromFileName("0069_-_MELE_SMITH_ITALIA.webp")).toBe("Mele Smith");
  });
  it("lascia vuoto il nome quando il file non lo dice", () => {
    expect(nameFromFileName("0114.webp")).toBe("");
    expect(nameFromFileName("IMG_5989.png")).toBe("");
  });
  it("propone settore, categoria, sottocategoria e tag da confermare", () => {
    expect(draftFromFile("a", "0102_-_SEDANO_IT.webp", "x")).toMatchObject({ name: "Sedano", sector: "Alimentari", category: "Frutta e verdura", subcategory: "Verdura", tags: "sedano, verdura" });
    expect(draftFromFile("b", "MELANZANE.jpg", "y").subcategory).toBe("Verdura");
    expect(draftFromFile("c", "LITCHI.jpg", "z")).toMatchObject({ name: "Litchi", sector: "", category: "" });
  });
});

describe("caricamento massivo: stato di ogni foto", () => {
  const sedano = draftFromFile("a", "0102_-_SEDANO_IT.webp", "x");
  it("è pronta solo con nome e collocazione dell'elenco", () => {
    expect(bulkStatus(sedano, [sedano], GALLERY, TAXONOMY)).toBe("pronta");
    const noName = draftFromFile("b", "0114.webp", "y");
    expect(bulkStatus(noName, [noName], GALLERY, TAXONOMY)).toBe("incompleta");
    const wrong = { ...sedano, id: "c", checksum: "c", subcategory: "Inventata" };
    expect(bulkStatus(wrong, [wrong], GALLERY, TAXONOMY)).toBe("incompleta");
  });
  it("resta da completare finché manca una sottocategoria disponibile", () => {
    const withoutSubcategory = { ...sedano, subcategory: "" };
    expect(bulkStatus(withoutSubcategory, [withoutSubcategory], GALLERY, TAXONOMY)).toBe("incompleta");
    const meat = { ...sedano, category: "Carne", subcategory: "" };
    expect(bulkStatus(meat, [meat], GALLERY, TAXONOMY)).toBe("pronta");
  });
  it("segnala la stessa foto solo sulla copia successiva", () => {
    const copy = { ...sedano, id: "b", fileName: "copia.webp" };
    expect(bulkStatus(sedano, [sedano, copy], GALLERY, TAXONOMY)).toBe("pronta");
    expect(bulkStatus(copy, [sedano, copy], GALLERY, TAXONOMY)).toBe("doppione");
  });
  it("avvisa, senza bloccare, quando il nome somiglia a uno già in galleria", () => {
    const scarola = draftFromFile("s", "0098_-_SCAROLA_IT.webp", "s");
    expect(bulkStatus(scarola, [scarola], GALLERY, TAXONOMY)).toBe("simile");
    expect(similarGalleryName("Pere Abate Extra", GALLERY)).toBe("Pere Abate");
    expect(similarGalleryName("Sedano", GALLERY)).toBeNull();
  });
});
