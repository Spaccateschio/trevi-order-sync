/**
 * Unica tabella di traduzione del registro della piattaforma: da (sezione, azione) a una frase in italiano.
 * Funzioni pure: non leggono e non scrivono nulla. Un'azione non in tabella non viene mai interpretata:
 * si mostra il suo nome tecnico reso leggibile.
 */
export type AuditKind = "team" | "vendita" | "altro";

export const AUDIT_KIND_LABELS: Record<AuditKind, string> = {
  team: "Team",
  vendita: "Richieste di vendita",
  altro: "Altro",
};

/** Nomi già ricavati dagli identificativi della riga; null quando non si trovano. */
export type AuditNames = { actor: string | null; person: string | null; company: string | null };

export type AuditEvent = { section: string; action: string; details: unknown };

export type AuditDescription = {
  kind: AuditKind;
  text: string;
  /** Motivo scritto da chi ha deciso, quando l'azione lo prevede e c'è. */
  reason: string | null;
  /** Limite noto di ciò che il registro dice per questa azione. */
  note: string | null;
  translated: boolean;
  /** Nome tecnico, per le verifiche. */
  technical: string;
};

type Parts = { actor: string; person: string; company: string; details: Record<string, unknown> };
type Entry = { kind: AuditKind; sentence: (parts: Parts) => string; usesReason?: true; note?: string };

/** Nomi delle pagine di analisi, come li scrive log_platform_analysis_view in details.sezione. */
const ANALYSIS_SECTIONS: Record<string, string> = {
  pannello: "Pannello", ordini: "Ordini nel tempo", aziende: "Aziende e utenti", articoli: "Articoli più venduti", prezzi: "Prezzi medi",
  zone: "Zone", fornitori: "Fornitori attivi", uso: "Uso dell'app", "ordini-nuovi": "Ordini nuovi",
};

const TABLE: Record<string, Entry> = {
  "analisi/aperta": {
    kind: "altro",
    sentence: (p) => {
      const section = p.details["sezione"];
      const label = typeof section === "string" ? ANALYSIS_SECTIONS[section] : undefined;
      return `${p.actor} ha aperto le analisi${label ? `: ${label}` : ""}`;
    },
  },
  "impostazioni/galleria_immagini_salvata": {
    kind: "altro",
    sentence: (p) => {
      const name = p.details["name"];
      return `${p.actor} ha salvato un'immagine nella galleria${typeof name === "string" && name.trim() !== "" ? `: ${name.trim()}` : ""}`;
    },
  },
  ...Object.fromEntries(([
    ["galleria_immagine_archiviata", "ha tolto un'immagine dalla galleria (archiviata, non cancellata)"],
    ["galleria_immagine_ripristinata", "ha rimesso in galleria un'immagine archiviata"],
    ["galleria_immagine_sostituita", "ha cambiato la foto di un'immagine della galleria"],
    ["galleria_immagine_foto_ripristinata", "ha rimesso la foto precedente a un'immagine della galleria"],
  ] as const).map(([action, words]) => [`impostazioni/${action}`, {
    kind: "altro" as const,
    sentence: (p: Parameters<Entry["sentence"]>[0]) => {
      const name = p.details["name"];
      return `${p.actor} ${words}${typeof name === "string" && name.trim() !== "" ? `: ${name.trim()}` : ""}`;
    },
  }])),
  "impostazioni/galleria_categoria_aggiunta": {
    kind: "altro",
    sentence: (p) => {
      const name = p.details["name"];
      const level = ["un settore", "una categoria", "una sottocategoria"][Number(p.details["level"])] ?? "una voce";
      return `${p.actor} ha aggiunto ${level} alla galleria${typeof name === "string" && name.trim() !== "" ? `: ${name.trim()}` : ""}`;
    },
  },
  "team/aggiungi_membro": {
    kind: "team",
    sentence: (p) => `${p.actor} ha aggiunto ${p.person} al team`,
  },
  "team/modifica_membro": {
    kind: "team",
    sentence: (p) => `${p.actor} ha modificato i permessi di ${p.person}`,
    note: "Il registro non indica quali permessi sono cambiati.",
  },
  "team/disattiva_membro": {
    kind: "team",
    sentence: (p) => `${p.actor} ha disattivato ${p.person} dal team`,
    note: "Il registro segna questa azione anche quando la disattivazione non ha avuto effetto.",
  },
  "team/riattiva_membro": {
    kind: "team",
    sentence: (p) =>
      `${p.person} è stato riattivato nel team${p.details["origine"] === "richiesta_titolare" ? " su richiesta del titolare" : ""}`,
    note: "Nessun comando dell'app scrive questa azione: la riga è stata registrata fuori dall'app.",
  },
  "aziende/sell_request.approved": {
    kind: "vendita",
    sentence: (p) => `Richiesta di vendita approvata a ${p.company}`,
    usesReason: true,
  },
  "aziende/sell_request.rejected": {
    kind: "vendita",
    sentence: (p) => `Richiesta di vendita rifiutata a ${p.company}`,
    usesReason: true,
  },
};

/** Coppie sezione/azione tradotte, per i test e per i controlli di copertura. */
export const TRANSLATED_AUDIT_KEYS = Object.keys(TABLE);

const clean = (value: string | null | undefined) => (value ?? "").trim();

/** «sell_request.expired» → «Sell request expired». Mai vuoto. */
export function readableTechnicalName(action: string): string {
  const words = clean(action).replace(/[._-]+/g, " ").replace(/\s+/g, " ").trim();
  if (words === "") return "Azione senza nome";
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function describeAuditEvent(event: AuditEvent, names: AuditNames): AuditDescription {
  const section = clean(event.section);
  const action = clean(event.action);
  const technical = `${section || "sezione mancante"} · ${action || "azione mancante"}`;
  const details =
    event.details !== null && typeof event.details === "object" && !Array.isArray(event.details)
      ? (event.details as Record<string, unknown>)
      : {};
  const entry = TABLE[`${section}/${action}`];
  if (!entry) {
    const readable = readableTechnicalName(action);
    return { kind: "altro", text: section ? `${readable} · ${section}` : readable, reason: null, note: null, translated: false, technical };
  }
  const rawReason = details["reason"];
  const reason = entry.usesReason && typeof rawReason === "string" && rawReason.trim() !== "" ? rawReason.trim() : null;
  return {
    kind: entry.kind,
    text: entry.sentence({
      actor: clean(names.actor) || "Una persona",
      person: clean(names.person) || "una persona",
      company: clean(names.company) || "un'azienda",
      details,
    }).replace(/^una persona/, "Una persona"),
    reason,
    note: entry.note ?? null,
    translated: true,
    technical,
  };
}
