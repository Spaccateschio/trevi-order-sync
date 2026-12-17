/**
 * Caricamento massivo della galleria: regole pure dell'anteprima.
 * Nessuna lettura o scrittura: le proposte nascono dal nome del file e restano da confermare una per una.
 */
import { parseKeywords } from "@/lib/image-library";

export type BulkTaxonomy = Record<string, Record<string, readonly string[]>>;

/** Elenco di esempio: nella fase reale arriva dall'elenco gestito di settori, categorie e sottocategorie. */
export const BULK_DEMO_TAXONOMY: BulkTaxonomy = {
  Alimentari: {
    "Frutta e verdura": ["Frutta", "Verdura", "Insalata", "Erbe aromatiche", "Frutta secca"],
    Carne: [],
    Pesce: [],
    Latticini: [],
    Dispensa: [],
    Bevande: [],
    Altro: [],
  },
};

/** Nomi di esempio già presenti in galleria, per mostrare l'avviso «forse c'è già». */
export const BULK_DEMO_GALLERY_NAMES = ["Scarola", "Pere Abate", "Lattuga", "Banane", "Zucchina", "Mela Golden"] as const;

export type BulkItem = { id: string; fileName: string; checksum: string; name: string; sector: string; category: string; subcategory: string; tags: string };
export type BulkStatus = "doppione" | "incompleta" | "simile" | "pronta";
export type BulkPlacement = { sector: string; category: string; subcategory: string };

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const ORIGINS = new Set(["it", "italia", "es", "spagna", "fr", "francia", "nl", "olanda"]);
const CAMERA = new Set(["img", "dsc", "dscn", "foto", "photo", "image", "pxl", "whatsapp", "screenshot", "copia", "copy"]);

/** «0102_-_SEDANO_IT.webp» → «Sedano». Un nome fatto solo di numeri o sigle della fotocamera resta vuoto: lo scrive l'amministratore. */
export function nameFromFileName(fileName: string): string {
  const words = fileName.replace(/\.[a-z0-9]+$/i, "").split(/[\s_\-.()]+/).filter(Boolean);
  while (words.length && /^\d+$/.test(words[0] ?? "")) words.shift();
  while (words.length && (ORIGINS.has(plain(words[words.length - 1] ?? "")) || /^\d+$/.test(words[words.length - 1] ?? ""))) words.pop();
  if (!words.length || words.every((word) => /^\d+$/.test(word) || CAMERA.has(plain(word)))) return "";
  return words.map((word) => word.charAt(0).toLocaleUpperCase("it") + word.slice(1).toLocaleLowerCase("it")).join(" ").slice(0, 60);
}

const fv = (subcategory: string): BulkPlacement => ({ sector: "Alimentari", category: "Frutta e verdura", subcategory });
const food = (category: string): BulkPlacement => ({ sector: "Alimentari", category, subcategory: "" });
const STEMS: readonly (readonly [string, BulkPlacement])[] = [
  ...["mela", "mele", "pera", "pere", "uva", "prugn", "banan", "aranc", "fragol", "ananas", "limon", "kiwi", "pesc", "mango"].map((stem) => [stem, fv("Frutta")] as const),
  ...["melanz", "zucc", "porr", "sedan", "carot", "finocch", "spinac", "cavol", "patat", "pomodor", "cipoll", "aglio", "peperon"].map((stem) => [stem, fv("Verdura")] as const),
  ...["lattug", "indivia", "scarol", "radicch", "insalat", "rucola"].map((stem) => [stem, fv("Insalata")] as const),
  ...["basilic", "rosmarin", "prezzemol", "salvia"].map((stem) => [stem, fv("Erbe aromatiche")] as const),
  ...["noci", "noce", "mandorl", "nocciol"].map((stem) => [stem, fv("Frutta secca")] as const),
  ...["pasta", "riso", "olio", "farina"].map((stem) => [stem, food("Dispensa")] as const),
  ...["latte", "mozzarell", "yogurt", "formagg"].map((stem) => [stem, food("Latticini")] as const),
  ...["acqua", "succo", "vino", "birra"].map((stem) => [stem, food("Bevande")] as const),
];

/** Proposta di collocazione dalla prima parola riconosciuta (radice più lunga); nessuna parola nota → nessuna proposta. */
export function guessPlacement(name: string): BulkPlacement | null {
  let best: readonly [string, BulkPlacement] | null = null;
  for (const word of plain(name).split(/\s+/)) {
    for (const entry of STEMS) if (word.startsWith(entry[0]) && (!best || entry[0].length > best[0].length)) best = entry;
    if (best) break;
  }
  return best ? best[1] : null;
}

/** Tag proposti: parole del nome più la voce più specifica della collocazione. */
export function proposedTags(name: string, placement: BulkPlacement | null): string {
  const words = plain(name).split(/\s+/).filter((word) => word.length >= 3);
  const group = placement ? plain(placement.subcategory || placement.category) : "";
  return parseKeywords([...words, group].join(",")).join(", ");
}

/** Nome di galleria uguale, o contenuto parola per parola nel nome nuovo (e viceversa): solo un avviso, mai un blocco. */
export function similarGalleryName(name: string, gallery: readonly string[]): string | null {
  const words = plain(name).split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  return gallery.find((existing) => {
    const other = plain(existing).split(/\s+/).filter(Boolean);
    return other.every((word) => words.includes(word)) || words.every((word) => other.includes(word));
  }) ?? null;
}

/** Foto identica a una precedente della stessa coda (stessa impronta), mai per nome. */
export function sameFileBefore(item: BulkItem, queue: readonly BulkItem[]): BulkItem | null {
  const index = queue.findIndex((other) => other.id === item.id);
  return queue.slice(0, index < 0 ? queue.length : index).find((other) => other.checksum === item.checksum) ?? null;
}

export function bulkStatus(item: BulkItem, queue: readonly BulkItem[], gallery: readonly string[], taxonomy: BulkTaxonomy): BulkStatus {
  if (sameFileBefore(item, queue)) return "doppione";
  const categories = taxonomy[item.sector];
  const subcategories = categories?.[item.category];
  if (!item.name.trim() || !subcategories || (subcategories.length > 0 && item.subcategory === "") || (item.subcategory !== "" && !subcategories.includes(item.subcategory))) return "incompleta";
  return similarGalleryName(item.name, gallery) ? "simile" : "pronta";
}

/** Foto nuova in coda: tutto ciò che è proposto resta modificabile e nulla è confermato. */
export function draftFromFile(id: string, fileName: string, checksum: string): BulkItem {
  const name = nameFromFileName(fileName);
  const placement = guessPlacement(name);
  return { id, fileName, checksum, name, sector: placement?.sector ?? "", category: placement?.category ?? "", subcategory: placement?.subcategory ?? "", tags: name ? proposedTags(name, placement) : "" };
}
