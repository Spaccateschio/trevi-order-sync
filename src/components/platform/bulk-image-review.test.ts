import { describe, expect, it } from "vitest";
import { BULK_DEMO_GALLERY_NAMES as GALLERY, BULK_DEMO_TAXONOMY as TAXONOMY, bulkSaveSummary, bulkStatus, bulkStatusWithGallery, draftFromFile, fitToTaxonomy, nameFromFileName, similarGalleryName, takeBatch, taxonomyFromCategories, isStaleDraft, takeDraftBatch } from "./bulk-image-review";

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

describe("caricamento massivo reale: galleria vera", () => {
  const sedano = draftFromFile("a", "0102_-_SEDANO_IT.webp", "x");
  it("accetta al massimo 20 foto per volta, contando quelle già in attesa", () => {
    const files = Array.from({ length: 25 }, (_, index) => index);
    expect(takeBatch(files, 0)).toEqual({ accepted: files.slice(0, 20), left: 5 });
    expect(takeBatch(files.slice(0, 5), 18)).toEqual({ accepted: [0, 1], left: 3 });
    expect(takeBatch(files.slice(0, 3), 20)).toEqual({ accepted: [], left: 3 });
  });
  it("non blocca il nome simile: resta un avviso e la foto si può confermare", () => {
    expect(bulkStatusWithGallery(sedano, [sedano], { same: null, similar: "Sedano" }, TAXONOMY)).toBe("simile");
    expect(bulkStatusWithGallery({ ...sedano, name: "Finocchi" }, [sedano], { same: null, similar: "Sedano" }, TAXONOMY)).toBe("pronta");
    expect(bulkStatusWithGallery(sedano, [sedano], null, TAXONOMY)).toBe("pronta");
  });
  it("lascia in «Da sistemare» la foto identica a una già in galleria", () => {
    expect(bulkStatusWithGallery(sedano, [sedano], { same: "Sedano verde", similar: null }, TAXONOMY)).toBe("doppione");
  });
  it("usa l'elenco gestito e non propone voci che non ne fanno parte", () => {
    const taxonomy = taxonomyFromCategories([{ id: "s", name: "Alimentari", parentId: null }, { id: "c", name: "Frutta e verdura", parentId: "s" }, { id: "u", name: "Frutta", parentId: "c" }, { id: "k", name: "Carne", parentId: "s" }]);
    expect(taxonomy).toEqual({ Alimentari: { "Frutta e verdura": ["Frutta"], Carne: [] } });
    expect(fitToTaxonomy(sedano, taxonomy)).toMatchObject({ sector: "Alimentari", category: "Frutta e verdura", subcategory: "" });
    expect(fitToTaxonomy(sedano, {})).toMatchObject({ sector: "", category: "", subcategory: "" });
    expect(bulkStatusWithGallery(fitToTaxonomy(sedano, taxonomy), [sedano], null, taxonomy)).toBe("incompleta");
  });
  it("prende 20 foto per caricamento e non porta le bozze oltre 100", () => {
    const files = Array.from({ length: 22 }, (_, index) => index);
    expect(takeDraftBatch(files, 0)).toEqual({ accepted: files.slice(0, 20), overBatch: 2, overTotal: 0 });
    expect(takeDraftBatch(files.slice(0, 20), 95)).toEqual({ accepted: files.slice(0, 5), overBatch: 0, overTotal: 15 });
    expect(takeDraftBatch(files.slice(0, 3), 100)).toEqual({ accepted: [], overBatch: 0, overTotal: 3 });
    expect(takeDraftBatch(files.slice(0, 3), 40)).toEqual({ accepted: [0, 1, 2], overBatch: 0, overTotal: 0 });
  });
  it("segnala la bozza ferma da più di 30 giorni, senza toccare le altre", () => {
    const now = new Date("2026-12-18T12:00:00Z");
    expect(isStaleDraft("2026-11-17T11:00:00Z", now)).toBe(true);
    expect(isStaleDraft("2026-11-18T12:00:00Z", now)).toBe(false);
    expect(isStaleDraft("2026-12-17T12:00:00Z", now)).toBe(false);
    expect(isStaleDraft(null, now)).toBe(false);
  });
  it("lascia in «Da sistemare» anche la foto identica a un'immagine archiviata", () => {
    expect(bulkStatusWithGallery(sedano, [sedano], { same: "Sedano", similar: null, archived: true }, TAXONOMY)).toBe("doppione");
  });
  it("riassume il salvataggio senza nascondere le foto non salvate", () => {
    expect(bulkSaveSummary(3, 0)).toBe("3 immagini salvate in galleria.");
    expect(bulkSaveSummary(2, 1)).toContain("1 non salvata");
  });
});
