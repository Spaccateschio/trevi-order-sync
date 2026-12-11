/**
 * Regole pure di «Conferma ricezione merci» e «Segnala un problema» (scelte di Andrea dell'11/12).
 * Qui non si legge né si scrive nulla: si decide solo cosa viene caricato e cosa si può segnalare.
 */
export type ProblemKind = "reso" | "rovinata" | "quantita_diversa" | "prodotto_diverso" | "non_arrivato" | "altro";
export type ProblemReport = { kind: ProblemKind; description: string; writtenQty: number | null; reportedAfterConfirm: boolean };

export const PROBLEM_KINDS: ReadonlyArray<{ kind: ProblemKind; label: string; hint: string }> = [
  { kind: "reso", label: "Reso", hint: "Riporto indietro il prodotto" },
  { kind: "rovinata", label: "Merce rovinata o qualità scadente", hint: "È arrivata ma non va bene" },
  { kind: "quantita_diversa", label: "Quantità diversa da quella scritta", hint: "Ne è arrivata di più o di meno" },
  { kind: "prodotto_diverso", label: "Prodotto diverso da quello ordinato", hint: "È arrivato un altro articolo" },
  { kind: "non_arrivato", label: "Non arrivato", hint: "È nel documento ma non c'è" },
  { kind: "altro", label: "Altro", hint: "Lo spieghi nella descrizione" },
];
export const PROBLEM_LABEL: Record<ProblemKind, string> = Object.fromEntries(PROBLEM_KINDS.map((p) => [p.kind, p.label])) as Record<ProblemKind, string>;
export const PROBLEM_WINDOW_DAYS = 7;
export const PROBLEM_DESCRIPTION_MAX = 1000;

/** Motivo della contestazione esistente a cui si aggancia la segnalazione («reso» e «prodotto_diverso» sono i due nuovi). */
export function disputeReasonFor(kind: ProblemKind, writtenQty: number | null, ddtQty: number | null): string {
  if (kind === "reso") return "reso";
  if (kind === "rovinata") return "qualita";
  if (kind === "prodotto_diverso") return "prodotto_diverso";
  if (kind === "non_arrivato") return "non_consegnato";
  if (kind === "quantita_diversa") return writtenQty != null && ddtQty != null && writtenQty > ddtQty ? "quantita_superiore" : "quantita_inferiore";
  return "altro";
}

/**
 * Quantità che la conferma unica carica per una riga.
 * Non arrivato = riga non caricata (0); Quantità diversa = quantità scritta; tutti gli altri problemi = quantità del DDT.
 * Una segnalazione fatta dopo la conferma non cambia più il carico: serve «Correggi».
 */
export function loadedQuantity(ddtQty: number, problem: ProblemReport | null): number {
  if (!problem || problem.reportedAfterConfirm) return ddtQty;
  if (problem.kind === "non_arrivato") return 0;
  if (problem.kind === "quantita_diversa") return problem.writtenQty ?? ddtQty;
  return ddtQty;
}

/** Descrizione obbligatoria solo per «Altro»; «Quantità diversa» su una riga chiede la quantità arrivata, diversa dal DDT. */
export function canSaveProblem(kind: ProblemKind | null, description: string, writtenQty: number | null, ddtQty: number | null, wholeDelivery = false): boolean {
  if (!kind || description.length > PROBLEM_DESCRIPTION_MAX) return false;
  if (kind === "altro" && !description.trim()) return false;
  if (kind === "quantita_diversa" && !wholeDelivery) return writtenQty != null && writtenQty >= 0 && writtenQty !== ddtQty;
  return true;
}

/** Prima della conferma si può sempre segnalare; dopo, entro 7 giorni. */
export function canReportProblem(confirmedAt: Date | null, now: Date): boolean {
  if (!confirmedAt) return true;
  return now.getTime() - confirmedAt.getTime() <= PROBLEM_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}

export type ConfirmRow = { id: string; ddtQty: number | null; safe: boolean };
/** Un problema o una riga non sicura non bloccano mai le altre: ogni riga ha il suo esito. */
export function singleConfirmOutcome(rows: ConfirmRow[], problems: Record<string, ProblemReport | undefined>) {
  const loaded: Record<string, number> = {};
  const notLoaded: string[] = [];
  const waiting: string[] = [];
  for (const row of rows) {
    if (!row.safe || row.ddtQty == null) { waiting.push(row.id); continue; }
    const q = loadedQuantity(row.ddtQty, problems[row.id] ?? null);
    if (q > 0) loaded[row.id] = q; else notLoaded.push(row.id);
  }
  return { loaded, notLoaded, waiting };
}
