export type DemoCategory = {
  id: string;
  name: string;
  subcategories: string[];
};

export type DemoSector = {
  id: string;
  name: string;
  categories: DemoCategory[];
};

// Solo dati dimostrativi: l'elenco reale sarà unico per tutta la piattaforma.
export const PLATFORM_SECTORS: DemoSector[] = [
  {
    id: "alimentari",
    name: "Alimentari",
    categories: [
      { id: "frutta-verdura", name: "Frutta e verdura", subcategories: ["Frutta", "Verdura", "Erbe aromatiche"] },
      { id: "dispensa", name: "Dispensa", subcategories: ["Olio e condimenti", "Pasta e riso"] },
    ],
  },
  {
    id: "pescheria",
    name: "Pescheria",
    categories: [
      { id: "pesce-fresco", name: "Pesce fresco", subcategories: ["Pesce intero", "Molluschi", "Crostacei"] },
    ],
  },
  {
    id: "macelleria",
    name: "Macelleria",
    categories: [
      { id: "carne-fresca", name: "Carne fresca", subcategories: ["Carne bovina", "Carne suina", "Pollame"] },
    ],
  },
  {
    id: "ferramenta",
    name: "Ferramenta",
    categories: [
      { id: "utensili", name: "Utensili", subcategories: ["Utensili manuali", "Manutenzione"] },
    ],
  },
  {
    id: "gioielleria",
    name: "Gioielleria",
    categories: [
      { id: "gioielli", name: "Gioielli", subcategories: ["Collane", "Anelli", "Orecchini"] },
    ],
  },
];

export function selectedPlatformSectors(ids: readonly string[]): DemoSector[] {
  return PLATFORM_SECTORS.filter((sector) => ids.includes(sector.id));
}

export function sectorForCategory(categoryId: string): DemoSector | undefined {
  return PLATFORM_SECTORS.find((sector) => sector.categories.some((category) => category.id === categoryId));
}

export function showSectorFilters(selectedIds: readonly string[]): boolean {
  return selectedIds.length > 1;
}
