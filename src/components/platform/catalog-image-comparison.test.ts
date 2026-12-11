import { describe, expect, it } from "vitest";
import { compareCatalogImages, missingCatalogNames } from "./catalog-image-comparison";

const images = [{ name: "Ananas", category: "Frutta", keywords: ["ananas"] }];
describe("confronto cataloghi e galleria", () => {
  it("propone Ananas senza modificare né assegnare la foto al prodotto", () => {
    const products = [{ id: "1", name: "ANANAS COSTA RICA", hasImage: false }];
    const before = structuredClone(products);
    const result = compareCatalogImages(products, images);
    expect(result[0]?.suggestions).toEqual(images);
    expect(result[0]?.status).toBe("suggerita");
    expect(products).toEqual(before);
    expect(products[0]?.hasImage).toBe(false);
  });
  it("conserva le immagini già presenti senza proporre sostituzioni", () => {
    expect(compareCatalogImages([{ id: "2", name: "Ananas", hasImage: true }], images)[0]).toMatchObject({ status: "presente", suggestions: [] });
  });
  it("raccoglie solo i nomi senza immagini adatte, senza doppioni", () => {
    const rows = compareCatalogImages([
      { id: "1", name: "Ananas", hasImage: false }, { id: "2", name: "Litchi", hasImage: false },
      { id: "3", name: "LITCHI", hasImage: false }, { id: "4", name: "Mango", hasImage: true },
    ], images);
    expect(missingCatalogNames(rows)).toEqual(["LITCHI"]);
  });
});