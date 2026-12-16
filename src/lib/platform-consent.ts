/** Testo e versione del consenso ai dati d'uso. La versione deve coincidere con _platform_consent_version() nel database:
 * cambiare il testo significa cambiare la versione in entrambi i punti, e la fascia ricompare a tutti. Solo costanti e regole pure. */
export const CONSENT_VERSION = "bozza 1 · 16/12/2026";
export const USAGE_RETENTION_MONTHS = 13;
export const CONSENT_TEXT = `Per gestire e migliorare il servizio raccogliamo dati su come viene usata la piattaforma (pagine aperte e comandi usati, con il solo ruolo) e dati di mercato (articoli, quantità, prezzi, zone). Li leggiamo solo in forma aggregata e anonima: nessuno vede cosa fa la tua azienda.`;

export type ConsentSource = "primo_accesso" | "registrazione";

/** «Non ora» vale solo su questo dispositivo e per questa versione del testo. */
export const CONSENT_SNOOZE_DAYS = 30;
export const CONSENT_SNOOZE_KEY = "suitefficio-consent-later";
export const CONSENT_SIGNUP_KEY = "suitefficio-consent-signup";

/** Percorsi dove la fascia non compare: accesso, pagine pubbliche con link e l'informativa stessa. */
const QUIET_PREFIXES = ["/auth", "/reset-password", "/consegna", "/invito", "/informativa-privacy", "/diventa-fornitore", "/registrazione-fornitore"];

export function consentBannerAllowedOn(pathname: string): boolean {
  return !QUIET_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`) || pathname.startsWith(`${prefix}-`));
}

/** Valore salvato da «Non ora»: versione e momento. Scaduto, di un'altra versione o illeggibile = la fascia torna. */
export function consentSnoozed(stored: string | null, now: number, version: string = CONSENT_VERSION): boolean {
  if (!stored) return false;
  const split = stored.lastIndexOf("|");
  if (split < 0) return false;
  const at = Number(stored.slice(split + 1));
  if (stored.slice(0, split) !== version || !Number.isFinite(at)) return false;
  return now - at < CONSENT_SNOOZE_DAYS * 86_400_000 && now >= at;
}

export function consentSnoozeValue(now: number, version: string = CONSENT_VERSION): string {
  return `${version}|${now}`;
}

/** Chi ha già accettato, o ha appena detto «Non ora», non vede la fascia. */
export function showConsentBanner(input: { signedIn: boolean; accepted: boolean; snoozed: boolean; pathname: string }): boolean {
  return input.signedIn && !input.accepted && !input.snoozed && consentBannerAllowedOn(input.pathname);
}
