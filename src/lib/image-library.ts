/**
 * Libreria condivisa delle immagini dei prodotti: regole pure (anteprima).
 * Nessuna lettura o scrittura: la fase reale dovrà rispecchiare queste regole nel database.
 */
export const LIBRARY_SIDE = 512;
export const LIBRARY_NAME_MAX = 60;
export const LIBRARY_KEYWORDS_MAX = 10;
export const ALL_CATEGORIES = "tutte";

export type LibraryEntry = { id: string; name: string; category: string; keywords: string[]; checksum: string };
/** Voce dell'elenco gestito: senza genitore è un settore, sotto un settore è una categoria, sotto una categoria è una sottocategoria. */
export type LibraryCategory = { id: string; name: string; parentId: string | null };

/** Voci figlie di un genitore (null = settori), in ordine alfabetico. */
export function categoryChildren(rows: readonly LibraryCategory[], parentId: string | null): LibraryCategory[] {
  return rows.filter((row) => row.parentId === parentId).sort((a, b) => a.name.localeCompare(b.name, "it"));
}

/** Settore e categoria sono obbligatori e presi dall'elenco; la sottocategoria è facoltativa ma deve appartenere alla categoria scelta. */
export function categoryChoiceError(rows: readonly LibraryCategory[], sectorId: string, categoryId: string, subcategoryId: string): string | null {
  const find = (id: string) => rows.find((row) => row.id === id);
  const sector = find(sectorId);
  if (!sector || sector.parentId !== null) return "Scegli un settore.";
  const category = find(categoryId);
  if (!category || category.parentId !== sector.id) return "Scegli una categoria.";
  if (subcategoryId && find(subcategoryId)?.parentId !== category.id) return "Scegli una sottocategoria della categoria indicata.";
  return null;
}
export type StoredFile = { id: string; checksum: string; byteSize: number };
export type ProductImageState = { ownPhoto: boolean; libraryImageId: string | null; preferLibrary: boolean };
export type ProductImageSource = "propria" | "libreria" | "nessuna";

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Ricerca: ogni parola cercata deve comparire in nome, settore, categoria, sottocategoria o tag. */
export function searchLibrary<T extends Pick<LibraryEntry, "name" | "category" | "keywords"> & { subcategory?: string | null; sector?: string | null }>(items: T[], query: string, category: string): T[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (category !== ALL_CATEGORIES && item.category !== category) return false;
    const haystack = normalize([item.name, item.category, item.subcategory ?? "", item.sector ?? "", ...item.keywords].join(" "));
    return words.every((word) => haystack.includes(word));
  });
}

/** Suggerimenti legati al nome del prodotto: ordinano soltanto, senza collegare immagini automaticamente. */
export function suggestLibraryImages<T extends Pick<LibraryEntry, "name" | "category" | "keywords">>(items: T[], productName: string, limit = 4): T[] {
  const normalizedProduct = normalize(productName);
  const words = normalizedProduct.split(/\s+/).filter((word) => word.length >= 3 && !/^\d+$/.test(word));
  if (!words.length || limit <= 0) return [];
  return items
    .map((item) => {
      const name = normalize(item.name);
      const nameWords = name.split(/\s+/);
      const keywords = item.keywords.map(normalize);
      let score = name && normalizedProduct.includes(name) ? 8 : 0;
      for (const word of words) {
        if (nameWords.includes(word)) score += 4;
        else if (name.includes(word)) score += 2;
        if (keywords.includes(word)) score += 3;
        else if (keywords.some((keyword) => keyword.length >= 3 && (keyword.includes(word) || word.includes(keyword)))) score += 1;
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name, "it"))
    .slice(0, limit)
    .map((entry) => entry.item);
}

/**
 * Immagine di galleria da mostrare a schermo per un prodotto senza foto: la prima dei suggerimenti per nome.
 * Solo presentazione: non collega nulla al prodotto, e una foto scelta a mano la sostituisce sempre.
 */
export function proposedLibraryImage<T extends Pick<LibraryEntry, "name" | "category" | "keywords">>(items: T[], productName: string | null | undefined): T | null {
  if (!productName?.trim()) return null;
  return suggestLibraryImages(items, productName, 1)[0] ?? null;
}

/** Parole chiave: separate da virgola, senza doppioni, in minuscolo, al massimo LIBRARY_KEYWORDS_MAX. */
export function parseKeywords(text: string): string[] {
  const seen = new Set<string>();
  for (const part of text.split(",")) {
    const word = part.trim().toLowerCase();
    if (word) seen.add(word);
  }
  return [...seen].slice(0, LIBRARY_KEYWORDS_MAX);
}

export function checkEntry(name: string, category: string, categories: readonly string[]): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Scrivi un nome.";
  if (trimmed.length > LIBRARY_NAME_MAX) return `Il nome può avere al massimo ${LIBRARY_NAME_MAX} caratteri.`;
  if (!categories.includes(category)) return "Scegli una categoria.";
  return null;
}

/**
 * Quale immagine mostra un prodotto. La foto propria resta finché l'utente non sceglie
 * in modo esplicito la libreria: nessun abbinamento automatico.
 */
export function productImageSource(state: ProductImageState, libraryIds: ReadonlySet<string>): ProductImageSource {
  const linked = state.libraryImageId !== null && libraryIds.has(state.libraryImageId);
  if (state.ownPhoto && !(state.preferLibrary && linked)) return "propria";
  if (linked) return "libreria";
  return "nessuna";
}

/** Un file è un doppione solo se è identico (stessa impronta), mai per nome. */
export function findLibraryDuplicate<T extends LibraryEntry>(checksum: string, items: T[]): T | null {
  return items.find((item) => item.checksum === checksum) ?? null;
}

export function duplicateGroups<T extends StoredFile>(files: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const file of files) groups.set(file.checksum, [...(groups.get(file.checksum) ?? []), file]);
  return [...groups.values()].filter((group) => group.length > 1);
}

/** Anteprima dell'importazione: ogni file diverso entra una volta sola; nulla viene cancellato. */
export function importPreview(files: StoredFile[]) {
  const first = new Map<string, StoredFile>();
  for (const file of files) if (!first.has(file.checksum)) first.set(file.checksum, file);
  const totalBytes = files.reduce((sum, file) => sum + file.byteSize, 0);
  const uniqueBytes = [...first.values()].reduce((sum, file) => sum + file.byteSize, 0);
  return {
    files: files.length,
    unique: first.size,
    duplicates: files.length - first.size,
    totalBytes,
    uniqueBytes,
    savedBytes: totalBytes - uniqueBytes,
  };
}

/** Prodotti che vedono un'immagine della libreria, quindi anche la sua sostituzione. */
export function linkedProducts<T extends { libraryImageId: string }>(links: T[], imageId: string): T[] {
  return links.filter((link) => link.libraryImageId === imageId);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toLocaleString("it-IT", { maximumFractionDigits: 0 })} KB`;
  return `${(kb / 1024).toLocaleString("it-IT", { maximumFractionDigits: 1 })} MB`;
}
