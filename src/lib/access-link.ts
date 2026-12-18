/**
 * Riconosce un link di accesso (recupero password, invito, conferma) dal frammento o dai parametri dell'indirizzo,
 * ovunque atterri: così la pagina iniziale non lo perde e la persona arriva sempre a «Scegli la tua password».
 * Legge solo il tipo e l'eventuale errore, mai i codici di accesso.
 */
export type AccessLinkKind = "password" | "expired" | null;

export const FORGOT_PASSWORD_NOTICE = "Se questa email ha un accesso, riceverai il link per scegliere la password. Apri solo l'ultima email ricevuta.";

export function accessLinkKind(hash: string, search = ""): AccessLinkKind {
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  const query = new URLSearchParams(search.replace(/^\?/, ""));
  const error = fragment.get("error_code") ?? query.get("error_code") ?? fragment.get("error") ?? query.get("error");
  if (error === "otp_expired" || error === "access_denied") return "expired";
  const type = fragment.get("type");
  if ((type === "recovery" || type === "invite") && fragment.get("access_token")) return "password";
  return null;
}
