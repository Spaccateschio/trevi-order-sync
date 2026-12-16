import { describe, expect, it } from "vitest";

import {
  ALL_CATEGORIES, categoryChildren, categoryChoiceError, checkEntry, duplicateGroups, findLibraryDuplicate, importPreview, linkedProducts, parseKeywords, productImageSource, searchLibrary, suggestLibraryImages,
} from "./image-library";

const items = [
  { id: "a", name: "Mela Golden", category: "Frutta", keywords: ["mele", "gialla"], checksum: "c1" },
  { id: "b", name: "Zucchina", category: "Verdura", keywords: ["zucchine", "verde"], checksum: "c2" },
  { id: "c", name: "Pesca gialla", category: "Frutta", keywords: ["pesche"], checksum: "c3" },
];

describe("ricerca nella libreria", () => {
  it("cerca in nome e parole chiave e rispetta il filtro per categoria", () => {
    expect(searchLibrary(items, "gialla", ALL_CATEGORIES).map((i) => i.id)).toEqual(["a", "c"]);
    expect(searchLibrary(items, "gialla mela", ALL_CATEGORIES).map((i) => i.id)).toEqual(["a"]);
    expect(searchLibrary(items, "", "Verdura").map((i) => i.id)).toEqual(["b"]);
    expect(searchLibrary(items, "ZUCCHINE", "Frutta")).toEqual([]);
  });
});

describe("suggerimenti per il prodotto", () => {
  it("propone la zucchina per un prodotto con la parola al plurale", () => {
    expect(suggestLibraryImages(items, "ZUCCHINE CHIARE").map((item) => item.id)).toEqual(["b"]);
  });
  it("mette la variante Golden prima delle altre mele", () => {
    const withRedApple = [...items, { id: "d", name: "Mela rossa", category: "Frutta", keywords: ["mele"], checksum: "c4" }];
    expect(suggestLibraryImages(withRedApple, "MELE GOLDEN 70/75").map((item) => item.id)).toEqual(["a", "d"]);
  });
  it("non inventa suggerimenti quando nessuna parola corrisponde", () => {
    expect(suggestLibraryImages(items, "BANANE")).toEqual([]);
  });
  it("rispetta il numero massimo richiesto", () => {
    expect(suggestLibraryImages(items, "PESCA GIALLE", 1)).toHaveLength(1);
  });
  it("trova l'ananas anche se il nome scritto include la provenienza", () => {
    const images = [{ id: "ananas", name: "Ananas", category: "Frutta", keywords: ["ananas"], checksum: "ananas" }, ...items];
    expect(suggestLibraryImages(images, "ANANAS COSTA RICA").map(image => image.id)).toEqual(["ananas"]);
  });
  it("cerca le parole chiave senza proporre immagini di categorie escluse", () => {
    const filtered = searchLibrary(items, "", "Verdura");
    expect(suggestLibraryImages(filtered, "zucchine marocco").map(image => image.id)).toEqual(["b"]);
    expect(suggestLibraryImages(filtered, "mele golden")).toEqual([]);
  });
});

describe("immagine mostrata dal prodotto", () => {
  const ids = new Set(["a"]);
  it("la foto propria resta finché l'utente non sceglie la libreria", () => {
    expect(productImageSource({ ownPhoto: true, libraryImageId: "a", preferLibrary: false }, ids)).toBe("propria");
    expect(productImageSource({ ownPhoto: true, libraryImageId: "a", preferLibrary: true }, ids)).toBe("libreria");
  });
  it("senza foto propria usa la libreria solo se collegata; nessun abbinamento automatico", () => {
    expect(productImageSource({ ownPhoto: false, libraryImageId: "a", preferLibrary: false }, ids)).toBe("libreria");
    expect(productImageSource({ ownPhoto: false, libraryImageId: null, preferLibrary: false }, ids)).toBe("nessuna");
    expect(productImageSource({ ownPhoto: true, libraryImageId: "zzz", preferLibrary: true }, ids)).toBe("propria");
  });
});

describe("doppioni e importazione", () => {
  const files = [
    { id: "1", checksum: "x", byteSize: 100 },
    { id: "2", checksum: "x", byteSize: 100 },
    { id: "3", checksum: "y", byteSize: 50 },
    { id: "4", checksum: "x", byteSize: 100 },
  ];
  it("riconosce i doppioni solo dal file identico", () => {
    expect(duplicateGroups(files).map((g) => g.map((f) => f.id))).toEqual([["1", "2", "4"]]);
    expect(findLibraryDuplicate("c2", items)?.id).toBe("b");
    expect(findLibraryDuplicate("altro", items)).toBeNull();
  });
  it("conta file, doppioni e spazio risparmiato", () => {
    expect(importPreview(files)).toEqual({ files: 4, unique: 2, duplicates: 2, totalBytes: 350, uniqueBytes: 150, savedBytes: 200 });
  });
});

describe("sostituzione e dati dell'immagine", () => {
  it("tutti i prodotti collegati vedono l'immagine sostituita", () => {
    const links = [{ productId: "p1", libraryImageId: "a" }, { productId: "p2", libraryImageId: "b" }, { productId: "p3", libraryImageId: "a" }];
    expect(linkedProducts(links, "a").map((l) => l.productId)).toEqual(["p1", "p3"]);
  });
  it("controlla nome e categoria e ripulisce le parole chiave", () => {
    expect(checkEntry("  ", "Frutta", ["Frutta"])).toBe("Scrivi un nome.");
    expect(checkEntry("Mela", "Pesce", ["Frutta"])).toBe("Scegli una categoria.");
    expect(checkEntry("Mela", "Frutta", ["Frutta"])).toBeNull();
    expect(parseKeywords(" Mele, rossa ,mele,, ")).toEqual(["mele", "rossa"]);
  });
});

describe("settore, categoria e sottocategoria dall'elenco", () => {
  const rows = [
    { id: "s1", name: "Alimentari", parentId: null },
    { id: "s2", name: "Ferramenta", parentId: null },
    { id: "c1", name: "Frutta e verdura", parentId: "s1" },
    { id: "c2", name: "Carne", parentId: "s1" },
    { id: "u2", name: "Verdura", parentId: "c1" },
    { id: "u1", name: "Frutta", parentId: "c1" },
  ];
  it("mostra solo le voci del livello scelto, in ordine alfabetico", () => {
    expect(categoryChildren(rows, null).map((row) => row.name)).toEqual(["Alimentari", "Ferramenta"]);
    expect(categoryChildren(rows, "c1").map((row) => row.name)).toEqual(["Frutta", "Verdura"]);
    expect(categoryChildren(rows, "s2")).toEqual([]);
  });
  it("settore e categoria sono obbligatori, la sottocategoria no", () => {
    expect(categoryChoiceError(rows, "", "", "")).toBe("Scegli un settore.");
    expect(categoryChoiceError(rows, "s1", "", "")).toBe("Scegli una categoria.");
    expect(categoryChoiceError(rows, "s1", "c2", "")).toBeNull();
    expect(categoryChoiceError(rows, "s1", "c1", "u1")).toBeNull();
  });
  it("rifiuta una categoria di un altro settore e una sottocategoria di un'altra categoria", () => {
    expect(categoryChoiceError(rows, "s2", "c1", "")).toBe("Scegli una categoria.");
    expect(categoryChoiceError(rows, "s1", "c2", "u1")).toBe("Scegli una sottocategoria della categoria indicata.");
  });
});
