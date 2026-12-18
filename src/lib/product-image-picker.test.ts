import { describe, expect, it } from "vitest";
import { canDetachLibraryPhoto, canChangeProductPhoto, canRemoveProductPhoto, needsPhotoReplacementConfirmation, PRODUCT_PHOTO_CHOICES } from "./product-image-picker";
describe("Foto prodotto", () => {
  it("amministratore può cambiare foto", () => expect(canChangeProductPhoto(["amministratore"])).toBe(true));
  it("operatore può cambiare senza approvazione", () => expect(canChangeProductPhoto(["operatore"])).toBe(true));
  it("trasportatore non può cambiare", () => expect(canChangeProductPhoto(["trasportatore"])).toBe(false));
  it("nessun ruolo non può cambiare", () => expect(canChangeProductPhoto([])).toBe(false));
  it("solo amministratore può rimuovere", () => {
    expect(canRemoveProductPhoto(["amministratore"])).toBe(true);
    expect(canRemoveProductPhoto(["operatore"])).toBe(false);
    expect(canRemoveProductPhoto(["trasportatore"])).toBe(false);
  });
  it("galleria prima, poi carica e scatta", () => expect(PRODUCT_PHOTO_CHOICES).toEqual(["galleria", "carica", "scatta"]));
  it("chiede conferma quando esiste foto propria", () => expect(needsPhotoReplacementConfirmation("foto-esistente")).toBe(true));
  it("operatore può tornare alla foto propria ma non lasciare senza foto", () => {
    expect(canDetachLibraryPhoto("foto-propria", false)).toBe(true);
    expect(canDetachLibraryPhoto(null, false)).toBe(false);
    expect(canDetachLibraryPhoto(null, true)).toBe(true);
  });
  it("prima foto non richiede sostituzione", () => expect(needsPhotoReplacementConfirmation(null)).toBe(false));
});
