/**
 * Regole pure dell'anteprima semplificata di «Arrivo merce» (richiesta di Andrea dell'11/12).
 * Qui non si legge né si scrive nulla: si decide solo cosa mostra ogni riga, cosa carica la conferma e quando una nota si può inviare.
 * Le differenze sono solo informazioni: nessuna riga chiede una scelta e nessuna blocca le altre.
 */
export type ReceiveRow = { id: string; ordered: number | null; ddt: number | null };
export type RowDifference = "nessuna" | "quantita_diversa" | "non_nel_documento" | "in_piu";

export const DIFFERENCE_LABEL: Record<Exclude<RowDifference, "nessuna">, string> = {
  quantita_diversa: "Quantità diversa",
  non_nel_documento: "Non nel documento",
  in_piu: "In più nel documento",
};

/** Etichetta informativa della riga: ordinato senza documento, documento senza ordine, quantità diverse. */
export function rowDifference(row: ReceiveRow): RowDifference {
  if (row.ordered == null) return "in_piu";
  if (row.ddt == null) return "non_nel_documento";
  return row.ordered === row.ddt ? "nessuna" : "quantita_diversa";
}

/**
 * Quantità che la conferma (a mano o automatica) carica: vale sempre il documento.
 * Articolo non nel documento = non arrivato (0); riga in più nel documento = mai caricata da sola (0).
 */
export function loadedQuantity(row: ReceiveRow): number {
  if (row.ordered == null || row.ddt == null) return 0;
  return row.ddt;
}

/** Ogni riga ha il suo esito e nessuna resta in attesa di una scelta. */
export function confirmOutcome(rows: ReceiveRow[]) {
  const loaded: Record<string, number> = {};
  const notArrived: string[] = [];
  const extra: string[] = [];
  for (const row of rows) {
    const q = loadedQuantity(row);
    if (q > 0) loaded[row.id] = q;
    else if (row.ordered == null) extra.push(row.id);
    else notArrived.push(row.id);
  }
  return { loaded, notArrived, extra };
}

export type NoteReason = "prodotto_errato" | "qualita" | "quantita_peso" | "consegna";
export type NoteScope = "articolo" | "ordine";
export type DeliveryNote = { scope: NoteScope; rowId: string | null; reason: NoteReason; description: string };

export const NOTE_REASONS: ReadonlyArray<{ reason: NoteReason; label: string }> = [
  { reason: "prodotto_errato", label: "Prodotto errato / sostituito" },
  { reason: "qualita", label: "Qualità non conforme" },
  { reason: "quantita_peso", label: "Quantità o peso errato" },
  { reason: "consegna", label: "Problema di consegna" },
];
export const NOTE_REASON_LABEL: Record<NoteReason, string> = Object.fromEntries(NOTE_REASONS.map((r) => [r.reason, r.label])) as Record<NoteReason, string>;
export const NOTE_WINDOW_DAYS = 7;
export const NOTE_DESCRIPTION_MAX = 1000;

/**
 * Motivo della contestazione a cui si aggancerà la nota nel collegamento reale.
 * «qualita» esiste già; «prodotto_diverso», «quantita_peso» e «consegna» sono motivi da aggiungere (da confermare con Andrea).
 */
export function disputeReasonFor(reason: NoteReason): string {
  if (reason === "prodotto_errato") return "prodotto_diverso";
  return reason;
}

/** Singolo articolo: serve l'articolo scelto. Descrizione obbligatoria solo per «Problema di consegna». */
export function canSendNote(scope: NoteScope, rowId: string | null, reason: NoteReason | null, description: string): boolean {
  if (!reason || description.length > NOTE_DESCRIPTION_MAX) return false;
  if (scope === "articolo" && !rowId) return false;
  if (reason === "consegna" && !description.trim()) return false;
  return true;
}

/** Prima della conferma una nota si può sempre inviare; dopo, entro 7 giorni. */
export function canAddNote(confirmedAt: Date | null, now: Date): boolean {
  if (!confirmedAt) return true;
  return now.getTime() - confirmedAt.getTime() <= NOTE_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}
