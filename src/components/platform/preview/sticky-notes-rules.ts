/** Regole pure dei post-it dell'area amministratore. Privati di chi li scrive; non toccano dati dell'app. */
export const NOTE_COLORS = ["giallo", "rosa", "verde", "azzurro", "arancio"] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];

export type StickyNote = {
  id: string;
  title: string;
  body: string;
  color: NoteColor;
  /** Data facoltativa, AAAA-MM-GG: con una data il post-it compare nel calendario. */
  dueDate: string | null;
  /** Pagina dove è nato. */
  pageKey: string;
  /** Appuntato su tutte le pagine. */
  everywhere: boolean;
  /** Posizione sulla scrivania, da 0 a 1 dello spazio libero. */
  x: number;
  y: number;
  /** Ordine di sovrapposizione: l'ultimo toccato sta sopra. */
  z: number;
  /** Quando è stato segnato fatto; null finché è aperto. */
  doneAt: string | null;
};

export const clamp01 = (value: number) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);

/** Post-it aperti da mostrare su una pagina: quelli nati lì e quelli appuntati ovunque. Mai quelli fatti. */
export function notesOnPage(notes: readonly StickyNote[], pageKey: string): StickyNote[] {
  return notes.filter((note) => note.doneAt === null && (note.everywhere || note.pageKey === pageKey));
}

export const openNotes = (notes: readonly StickyNote[]) => notes.filter((note) => note.doneAt === null);
export const doneNotes = (notes: readonly StickyNote[]) => notes.filter((note) => note.doneAt !== null);

/** «Fatto» chiude il post-it senza cancellarlo: resta nell'archivio e si può riaprire. */
export function completeNote(notes: readonly StickyNote[], id: string, when: string): StickyNote[] {
  return notes.map((note) => (note.id === id && note.doneAt === null ? { ...note, doneAt: when } : note));
}

export function reopenNote(notes: readonly StickyNote[], id: string): StickyNote[] {
  return notes.map((note) => (note.id === id ? { ...note, doneAt: null } : note));
}

/** Sposta un post-it restando dentro la scrivania e lo porta sopra agli altri. */
export function moveNote(notes: readonly StickyNote[], id: string, x: number, y: number): StickyNote[] {
  const top = notes.reduce((max, note) => Math.max(max, note.z), 0);
  return notes.map((note) => (note.id === id ? { ...note, x: clamp01(x), y: clamp01(y), z: note.z === top ? note.z : top + 1 } : note));
}

/** Inclinazione fissa per ogni post-it (tra 2 e 6 gradi, a destra o a sinistra): leggermente storto, mai dritto, mai casuale. */
export function noteTilt(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  const size = 2 + (hash % 5);
  return hash % 2 === 0 ? size : -size;
}
