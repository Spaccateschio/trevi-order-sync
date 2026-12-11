import { describe, expect, it } from "vitest";
import { hasAssignedCatalogImage } from "./catalog-image";

describe("foto assegnate dal fornitore visibili al cliente", () => {
  it("include la foto caricata dal fornitore", () => {
    expect(hasAssignedCatalogImage({ product_images: { id: "foto-zucchine" }, library_image_id: null })).toBe(true);
  });
  it("include la foto scelta dalla galleria anche senza caricamento proprio", () => {
    expect(hasAssignedCatalogImage({ product_images: null, library_image_id: "zucchine-galleria" })).toBe(true);
  });
  it("non scambia un prodotto senza foto per uno con foto assegnata", () => {
    expect(hasAssignedCatalogImage({ product_images: null, library_image_id: null })).toBe(false);
    expect(hasAssignedCatalogImage(null)).toBe(false);
  });
});