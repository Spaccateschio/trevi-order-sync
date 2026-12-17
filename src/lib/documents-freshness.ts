/**
 * Regole pure di «Aggiornato alle HH:MM» e della rotella di aggiornamento documenti.
 * L'ora è quella dell'ultimo documento o sincronizzazione ricevuti nell'Hub per le aziende mostrate.
 */
export type DocumentsFreshness = { lastSyncAt: string | null; lastAttemptAt: string | null; lastOutcome: string | null };
export type RefreshStatus = "aggiornato" | "gia_aggiornato" | "recente" | "non_riuscito";
export type RefreshResult = { status: RefreshStatus; newDocuments: number; freshness: DocumentsFreshness };

/** Una richiesta ogni 5 minuti per azienda: lo stesso limite è applicato dal database. */
export const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

const text = (value: unknown): string | null => (typeof value === "string" && value ? value : null);

export function parseFreshness(raw: unknown): DocumentsFreshness {
  const row = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  return { lastSyncAt: text(row["lastSyncAt"]), lastAttemptAt: text(row["lastAttemptAt"]), lastOutcome: text(row["lastOutcome"]) };
}

const TIME = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
const DAY = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit" });
const DAY_KEY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" });

/** «alle 14:05» se è oggi (Roma), altrimenti «il 16/12 alle 18:40». */
export function syncMoment(at: string, now: Date = new Date()): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return "";
  const time = TIME.format(date);
  return DAY_KEY.format(date) === DAY_KEY.format(now) ? `alle ${time}` : `il ${DAY.format(date)} alle ${time}`;
}

export function freshnessLabel(freshness: DocumentsFreshness | null | undefined, now: Date = new Date()): string {
  if (!freshness?.lastSyncAt) return "Nessun documento ricevuto finora";
  return `Aggiornato ${syncMoment(freshness.lastSyncAt, now)}`;
}

/** Aggiornamento fallito: i totali restano quelli salvati e lo si dice. */
export function failedLabel(freshness: DocumentsFreshness | null | undefined, now: Date = new Date()): string {
  if (!freshness?.lastSyncAt) return "Aggiornamento non riuscito";
  return `Aggiornamento non riuscito, dati ${syncMoment(freshness.lastSyncAt, now).replace(/^alle /, "delle ").replace(/^il /, "del ")}`;
}

/** true se è passato il tempo minimo dall'ultimo tentativo. */
export function canAskAgain(lastAttemptAt: string | null | undefined, now: Date = new Date()): boolean {
  if (!lastAttemptAt) return true;
  const last = new Date(lastAttemptAt).getTime();
  return Number.isNaN(last) || now.getTime() - last >= REFRESH_INTERVAL_MS;
}

export function refreshMessage(result: RefreshResult): string {
  if (result.status === "aggiornato") return result.newDocuments === 1 ? "1 nuovo documento" : `${result.newDocuments} nuovi documenti`;
  if (result.status === "non_riuscito") return failedLabel(result.freshness);
  return "Già aggiornato";
}

const code = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();

/** Dalla risposta del fornitore si tengono solo i documenti dei codici cliente delle aziende che hanno chiesto l'aggiornamento. */
export function documentsForCodes<T extends { customer_code: string | null | undefined }>(documents: readonly T[], codes: readonly string[]): T[] {
  const allowed = new Set(codes.map(code).filter(Boolean));
  return documents.filter((document) => allowed.has(code(document.customer_code)));
}

/** Periodo della domanda: dall'ultimo documento salvato a oggi, mai più di 31 giorni (limite del percorso esistente). */
export function refreshPeriod(since: string | null, today: string): { dal: string; al: string } {
  const day = (value: string) => Date.parse(`${value}T00:00:00.000Z`) / 86_400_000;
  const earliest = new Date((day(today) - 30) * 86_400_000).toISOString().slice(0, 10);
  const dal = since && /^\d{4}-\d{2}-\d{2}$/.test(since) && since >= earliest && since <= today ? since : since && since > today ? today : earliest;
  return { dal, al: today };
}
