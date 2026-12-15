import { describe, expect, it } from "vitest";

import { proposedLibraryImage } from "./image-library";
import { placeholderKind } from "./product-placeholder";

describe("foto proposta e segnaposto", () => {
  const gallery = [
    { id: "1", name: "Ananas", category: "Frutta", keywords: ["ananas", "frutta esotica"] },
    { id: "2", name: "Zucchina", category: "Verdura", keywords: ["zucchine"] },
  ];

  it("propone l'immagine di galleria adatta al nome, senza collegare nulla", () => {
    expect(proposedLibraryImage(gallery, "ANANAS COSTA RICA")?.id).toBe("1");
    expect(gallery).toHaveLength(2);
  });

  it("senza un nome adatto non propone niente", () => {
    expect(proposedLibraryImage(gallery, "LITCHI")).toBeNull();
    expect(proposedLibraryImage(gallery, "")).toBeNull();
    expect(proposedLibraryImage(gallery, null)).toBeNull();
  });

  it("il segnaposto segue la categoria, neutro quando manca", () => {
    expect(placeholderKind("Frutta fresca")).toBe("frutta");
    expect(placeholderKind("Agrumi")).toBe("frutta");
    expect(placeholderKind("Verdura")).toBe("verdura");
    expect(placeholderKind("Ortofrutta")).toBe("verdura");
    expect(placeholderKind("Erbe aromatiche")).toBe("erbe");
    expect(placeholderKind("Latticini")).toBe("latticini");
    expect(placeholderKind(null)).toBe("altro");
    expect(placeholderKind("Dispensa")).toBe("altro");
  });
});
