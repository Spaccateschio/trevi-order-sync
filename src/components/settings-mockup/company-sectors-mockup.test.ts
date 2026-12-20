import { describe, expect, it } from "vitest";

import { PLATFORM_SECTORS, sectorForCategory, showSectorFilters } from "./company-sectors-mockup";

describe("settori dell'azienda", () => {
  it("il prodotto eredita il settore dalla categoria", () => {
    expect(sectorForCategory("frutta-verdura")?.name).toBe("Alimentari");
    expect(sectorForCategory("pesce-fresco")?.name).toBe("Pescheria");
  });

  it("ogni categoria è collegata a un solo settore", () => {
    const categoryIds = PLATFORM_SECTORS.flatMap((sector) => sector.categories.map((category) => category.id));
    expect(new Set(categoryIds).size).toBe(categoryIds.length);
  });

  it("filtro e ordinamento per settore compaiono solo con più settori", () => {
    expect(showSectorFilters([])).toBe(false);
    expect(showSectorFilters(["alimentari"])).toBe(false);
    expect(showSectorFilters(["alimentari", "pescheria"])).toBe(true);
  });
});
