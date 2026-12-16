import { z } from "zod";
import { categoryChildren, LIBRARY_KEYWORDS_MAX, LIBRARY_NAME_MAX, type LibraryCategory } from "@/lib/image-library";

/** Proposta del riconoscimento della foto: solo un aiuto alla compilazione, mai salvata senza la conferma di chi carica. */
export type ImageSuggestion = { name: string; sector: string; category: string; subcategory: string; tags: string[] };

/** Elenco gestito in forma leggibile dal riconoscimento: «Settore > Categoria > Sottocategoria». */
export function taxonomyLines(rows: readonly LibraryCategory[]): string[] {
  return categoryChildren(rows, null).flatMap((sector) => {
    const categories = categoryChildren(rows, sector.id);
    if (!categories.length) return [sector.name];
    return categories.flatMap((category) => {
      const subs = categoryChildren(rows, category.id);
      return subs.length ? subs.map((sub) => `${sector.name} > ${category.name} > ${sub.name}`) : [`${sector.name} > ${category.name}`];
    });
  });
}

const raw = z.object({ name: z.string(), sector: z.string(), category: z.string(), subcategory: z.string(), tags: z.array(z.string()) });

/** Ripulisce la risposta: nome entro 60 caratteri, al massimo 10 tag senza doppioni; una risposta non leggibile non propone nulla. */
export function cleanSuggestion(text: string): ImageSuggestion | null {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { return null; }
  const result = raw.safeParse(parsed);
  if (!result.success) return null;
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const tag of result.data.tags) {
    const clean = tag.trim().slice(0, LIBRARY_NAME_MAX);
    const key = clean.toLowerCase();
    if (!clean || seen.has(key) || tags.length >= LIBRARY_KEYWORDS_MAX) continue;
    seen.add(key);
    tags.push(clean);
  }
  return { name: result.data.name.trim().slice(0, LIBRARY_NAME_MAX), sector: result.data.sector.trim(), category: result.data.category.trim(), subcategory: result.data.subcategory.trim(), tags };
}
