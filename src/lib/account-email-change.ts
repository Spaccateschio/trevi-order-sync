/**
 * Cambio dell'email di accesso: regole pure condivise da pagina Account, server ed email.
 *
 * L'indirizzo cambia solo dopo «Sono io» dalla vecchia email e la conferma dalla nuova.
 * Le decisioni vere restano nel database (funzioni *_account_email_change).
 */

/** Finché è spento non parte nessun messaggio: si accende solo dopo il collaudo approvato. */
export const ACCOUNT_EMAIL_CHANGE_EMAILS_ENABLED = false;

/** Stessa risposta in ogni caso: non deve rivelare se la nuova email è già di un altro accesso. */
export const EMAIL_CHANGE_REQUEST_ANSWER =
  "Se l'indirizzo può essere usato, riceverai i messaggi di conferma sulla vecchia e sulla nuova email.";

export const EMAIL_CHANGE_LINK_DAYS = 14;

/** Gli indirizzi nascono dall'origine pubblica: quella dell'editor richiede un accesso. */
const PUBLIC_ORIGIN = "https://suitefficio.com";
const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LINK_TOKEN = /^[0-9a-f]{32,200}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isEmailChangeLink(requestId: string | undefined, token: string | undefined): boolean {
  return Boolean(requestId && token && REQUEST_ID.test(requestId) && LINK_TOKEN.test(token));
}

function linkUrl(path: string, requestId: string, token: string): string {
  if (!isEmailChangeLink(requestId, token)) throw new Error("Link del cambio email non valido");
  return `${PUBLIC_ORIGIN}${path}?r=${encodeURIComponent(requestId)}&t=${encodeURIComponent(token)}`;
}

export function emailChangeConfirmUrl(requestId: string, token: string): string {
  return linkUrl("/cambio-email/conferma", requestId, token);
}

export function emailChangeRejectUrl(requestId: string, token: string): string {
  return linkUrl("/cambio-email/rifiuta", requestId, token);
}

/** n•••@dominio.it: abbastanza per riconoscerla, mai l'indirizzo intero. */
export function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at < 1) return "•••";
  return `${email.slice(0, 1)}•••${email.slice(at)}`;
}

export function emailChangeInputProblem(input: {
  currentEmail: string | null;
  newEmail: string;
  password: string;
}): string | null {
  const next = normalizeEmail(input.newEmail);
  if (!next) return "Scrivi la nuova email";
  if (next.length > 254 || !EMAIL.test(next)) return "La nuova email non è valida";
  if (input.currentEmail && next === normalizeEmail(input.currentEmail)) return "È già la tua email di accesso";
  if (!input.password) return "Scrivi la password attuale";
  return null;
}

export type PendingEmailChange = {
  newEmail: string;
  oldConfirmed: boolean;
  newConfirmed: boolean;
  expiresAt: string;
};

export function parsePendingEmailChange(value: unknown): PendingEmailChange | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const newEmail = row["newEmail"];
  const expiresAt = row["expiresAt"];
  if (typeof newEmail !== "string" || typeof expiresAt !== "string") return null;
  return { newEmail, expiresAt, oldConfirmed: row["oldConfirmed"] === true, newConfirmed: row["newConfirmed"] === true };
}

/** Cosa manca ancora, in parole: l'email cambia solo quando non manca più nulla. */
export function pendingEmailChangeLabel(pending: Pick<PendingEmailChange, "oldConfirmed" | "newConfirmed">): string {
  if (!pending.oldConfirmed && !pending.newConfirmed) return "In attesa di conferma dalla vecchia email e dalla nuova";
  if (!pending.oldConfirmed) return "In attesa di conferma dalla vecchia email";
  if (!pending.newConfirmed) return "In attesa di conferma dalla nuova email";
  return "Conferme ricevute: il cambio si sta completando";
}

export type EmailChangeSide = "vecchia_si" | "vecchia_no" | "nuova";
export type EmailChangeLinkStatus =
  | "aperta" | "non_valido" | "scaduta" | "completata" | "rifiutata" | "annullata" | "in_corso";

export type EmailChangeLinkView = {
  status: EmailChangeLinkStatus;
  side: EmailChangeSide | null;
  oldEmail: string;
  newEmail: string;
  oldConfirmed: boolean;
  newConfirmed: boolean;
};

const LINK_STATUSES: readonly EmailChangeLinkStatus[] = ["aperta", "scaduta", "completata", "rifiutata", "annullata", "in_corso"];
const SIDES: readonly EmailChangeSide[] = ["vecchia_si", "vecchia_no", "nuova"];

/** Una risposta sconosciuta non diventa mai «aperta»: il link è l'unica prova. */
export function parseEmailChangeLink(value: unknown): EmailChangeLinkView {
  const row = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const status = LINK_STATUSES.find((item) => item === row["status"]) ?? "non_valido";
  const side = SIDES.find((item) => item === row["side"]) ?? null;
  return {
    status,
    side,
    oldEmail: typeof row["oldEmail"] === "string" ? row["oldEmail"] : "",
    newEmail: typeof row["newEmail"] === "string" ? row["newEmail"] : "",
    oldConfirmed: row["oldConfirmed"] === true,
    newConfirmed: row["newConfirmed"] === true,
  };
}
