/**
 * Link pubblici dell'associazione aziende.
 *
 * L'email parte dal fornitore e viene aperta fuori dall'app: gli indirizzi devono
 * nascere sempre dall'origine pubblica, mai da quella dell'editor, che richiede un
 * accesso e non è raggiungibile da chi riceve il messaggio.
 */
const PUBLIC_ORIGIN = "https://suitefficio.com";

const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACCESS_TOKEN = /^[0-9a-f]{32,200}$/;

export function customerLinkDashboardUrl(): string {
  return `${PUBLIC_ORIGIN}/dashboard`;
}

/**
 * Indirizzo della pagina «Crea il tuo accesso»: chi lo apre non ha ancora una password
 * e la sceglie lì, restando vincolato all'email destinataria della richiesta.
 */
export function customerLinkAccessUrl(requestId: string, token: string): string {
  if (!REQUEST_ID.test(requestId)) throw new Error("Identificativo della richiesta non valido");
  if (!ACCESS_TOKEN.test(token)) throw new Error("Codice del link non valido");
  return `${PUBLIC_ORIGIN}/crea-accesso?r=${encodeURIComponent(requestId)}&t=${encodeURIComponent(token)}`;
}
