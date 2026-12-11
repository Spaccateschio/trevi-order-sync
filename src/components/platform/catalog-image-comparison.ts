import { suggestLibraryImages, type LibraryEntry } from "@/lib/image-library";

export type CatalogImageProduct = { id: string; name: string; hasImage: boolean };
export function compareCatalogImages<T extends Pick<LibraryEntry, "name" | "category" | "keywords">>(products: CatalogImageProduct[], images: T[]) {
  return products.map(product => ({ product, suggestions: product.hasImage ? [] : suggestLibraryImages(images, product.name), status: product.hasImage ? "presente" as const : suggestLibraryImages(images, product.name).length ? "suggerita" as const : "mancante" as const }));
}
export function missingCatalogNames(rows: ReturnType<typeof compareCatalogImages>): string[] {
  const unique = new Map<string, string>();
  for (const row of rows) {
    if (row.status !== "mancante") continue;
    const name = row.product.name.trim();
    if (name) unique.set(name.toLocaleLowerCase("it"), name);
  }
  return [...unique.values()];
}