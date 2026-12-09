import { describe, expect, it } from "vitest";
import { checkAppIcon, checkAppName } from "./app-icon";

describe("checkAppIcon", () => {
  it("rifiuta i formati non immagine", () => {
    expect(checkAppIcon({ type: "application/pdf", width: 512, height: 512 }).outcome).toBe("rifiutata");
  });
  it("rifiuta le immagini sotto 180 punti", () => {
    expect(checkAppIcon({ type: "image/png", width: 120, height: 120 }).outcome).toBe("rifiutata");
  });
  it("adatta le immagini non quadrate", () => {
    expect(checkAppIcon({ type: "image/jpeg", width: 1200, height: 600 }).outcome).toBe("adattata");
  });
  it("avvisa se è quadrata ma sotto 512 punti", () => {
    expect(checkAppIcon({ type: "image/png", width: 256, height: 256 }).outcome).toBe("avviso");
  });
  it("accetta un quadrato da 512 punti o più", () => {
    expect(checkAppIcon({ type: "image/webp", width: 1024, height: 1024 }).outcome).toBe("ok");
  });
});

describe("checkAppName", () => {
  it("accetta Suitefficio", () => expect(checkAppName("Suitefficio")).toBeNull());
  it("rifiuta il nome vuoto", () => expect(checkAppName("  ")).not.toBeNull());
  it("rifiuta i nomi oltre 12 caratteri", () => expect(checkAppName("Nome troppo lungo")).not.toBeNull());
});
