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

// ===== Funzione reale: stesse regole, confrontate con la galleria vera =====

/** Foto accettate in un singolo caricamento. */
export const BULK_MAX_FILES = 20;
/** Bozze totali (da sistemare + confermate) di un super amministratore. */
export const BULK_MAX_DRAFTS = 100;
/** Giorni senza modifiche dopo i quali una bozza viene segnalata, mai cancellata. */
export const BULK_STALE_DAYS = 30;
/** Esito del confronto con la galleria: `same` = immagine identica già salvata (`archived` se tolta dalla galleria), `similar` = nome uguale o simile. */
export type GalleryMatch = { same: string | null; similar: string | null; archived?: boolean };

/** Elenco gestito (settore → categoria → sottocategoria) nella forma usata dalle regole dell'anteprima. */
export function taxonomyFromCategories(rows: readonly { id: string; name: string; parentId: string | null }[]): BulkTaxonomy {
  const children = (parentId: string | null) => rows.filter((row) => row.parentId === parentId);
  return Object.fromEntries(children(null).map((sector) => [sector.name, Object.fromEntries(children(sector.id).map((category) => [category.name, children(category.id).map((sub) => sub.name)]))]));
}

/** Una proposta vale solo se è nell'elenco gestito: il livello non riconosciuto e quelli sotto restano da scegliere. */
export function fitToTaxonomy<T extends BulkPlacement>(item: T, taxonomy: BulkTaxonomy): T {
  const categories = taxonomy[item.sector];
  if (!categories) return { ...item, sector: "", category: "", subcategory: "" };
  const subcategories = categories[item.category];
  if (!subcategories) return { ...item, category: "", subcategory: "" };
  return subcategories.includes(item.subcategory) ? item : { ...item, subcategory: "" };
}

/** Stato con la galleria vera: l'immagine identica già salvata resta «Stessa foto»; il nome simile è solo un avviso. */
export function bulkStatusWithGallery(item: BulkItem, queue: readonly BulkItem[], match: GalleryMatch | null, taxonomy: BulkTaxonomy): BulkStatus {
  if (match?.same) return "doppione";
  return bulkStatus(item, queue, match?.similar ? [match.similar] : [], taxonomy);
}

/** Entrano solo le foto che stanno nel limite; le altre restano fuori e vengono contate. */
export function takeBatch<T>(files: readonly T[], pending: number, limit: number = BULK_MAX_FILES): { accepted: T[]; left: number } {
  const accepted = files.slice(0, Math.max(0, limit - pending));
  return { accepted, left: files.length - accepted.length };
}

/** Un caricamento prende al massimo 20 foto e non porta le bozze oltre 100: le escluse sono contate per motivo. */
export function takeDraftBatch<T>(files: readonly T[], drafts: number): { accepted: T[]; overBatch: number; overTotal: number } {
  const batch = files.slice(0, BULK_MAX_FILES);
  const accepted = batch.slice(0, Math.max(0, BULK_MAX_DRAFTS - drafts));
  return { accepted, overBatch: files.length - batch.length, overTotal: batch.length - accepted.length };
}

/** Bozza mai toccata da più di 30 giorni: solo un avviso. */
export function isStaleDraft(updatedAt: string | null, now: Date): boolean {
  if (!updatedAt) return false;
  const time = Date.parse(updatedAt);
  return Number.isFinite(time) && now.getTime() - time > BULK_STALE_DAYS * 24 * 60 * 60 * 1000;
}

export function bulkSaveSummary(saved: number, failed: number): string {
  const ok = saved === 1 ? "1 immagine salvata in galleria" : `${saved} immagini salvate in galleria`;
  if (!failed) return `${ok}.`;
  return `${ok}, ${failed === 1 ? "1 non salvata: è tornata" : `${failed} non salvate: sono tornate`} in «Da sistemare» con il motivo.`;
}
