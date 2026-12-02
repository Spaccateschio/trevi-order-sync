// Explicit authorization is required before enabling real sends for this feature.
export const SELL_REQUEST_EMAILS_ENABLED = false;

export function canDisableCompanyProfile(buys: boolean, sells: boolean, profile: "buys" | "sells") {
  return profile === "buys" ? buys && sells : sells && buys;
}

// Disattivazione di «Compro»/«Vendo»: sempre con password e motivazione.
export const PROFILE_DISABLE_REASONS = [
  { code: "errore_attivazione", label: "Profilo attivato per errore" },
  { code: "non_serve", label: "Non usiamo più questa funzione" },
  { code: "sospensione_temporanea", label: "Sospensione temporanea (chiusura, ferie, stagione)" },
  { code: "altro_sistema", label: "Passiamo a un altro sistema" },
  { code: "cessata_attivita", label: "Cessata attività" },
  { code: "altro", label: "Altro (scrivi il motivo)" },
] as const;
export type ProfileDisableReason = (typeof PROFILE_DISABLE_REASONS)[number]["code"];
export const PROFILE_DISABLE_REASON_CODES = PROFILE_DISABLE_REASONS.map((r) => r.code) as [ProfileDisableReason, ...ProfileDisableReason[]];
export const PROFILE_DISABLE_TEXT_MIN = 5;
export const PROFILE_DISABLE_TEXT_MAX = 300;

/** Ritorna il messaggio che blocca la disattivazione, oppure null se la richiesta è completa. */
export function profileDisableProblem(input: { reasonCode: string; reasonText: string; password: string }): string | null {
  if (!PROFILE_DISABLE_REASON_CODES.includes(input.reasonCode as ProfileDisableReason)) return "Scegli una motivazione.";
  const text = input.reasonText.trim();
  if (input.reasonCode === "altro" && text.length < PROFILE_DISABLE_TEXT_MIN) return `Scrivi la motivazione (almeno ${PROFILE_DISABLE_TEXT_MIN} caratteri).`;
  if (text.length > PROFILE_DISABLE_TEXT_MAX) return `La motivazione può avere al massimo ${PROFILE_DISABLE_TEXT_MAX} caratteri.`;
  if (!input.password) return "Inserisci la password.";
  return null;
}
