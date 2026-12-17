/**
 * Regole pure dell'anteprima «periodo di transizione delle vecchie email».
 * Dopo l'unione sotto l'email del titolare, la vecchia email entra ancora per 10 giorni con un avviso,
 * poi viene solo disattivata per l'accesso: nessun utente è cancellato e si può riattivare.
 */
export const TRANSITION_DAYS = 10;
export const URGENT_DAYS = 3;

export type TransitionStatus = "attiva" | "avviso" | "avviso_urgente" | "disattivata";
export type OldEmailState = { reactivated: boolean };

const DAY = 86_400_000;
const utc = (day: string) => Date.parse(`${day.slice(0, 10)}T00:00:00Z`);

/** Giorni di calendario fra la conferma e oggi (mai negativi). */
export function daysElapsed(confirmedOn: string, today: string): number {
  return Math.max(0, Math.round((utc(today) - utc(confirmedOn)) / DAY));
}

/** Giorni che restano prima della disattivazione: 10 il giorno della conferma, 0 dal decimo giorno. */
export function daysLeft(confirmedOn: string, today: string): number {
  return Math.max(0, TRANSITION_DAYS - daysElapsed(confirmedOn, today));
}

/** Giorno dal quale la vecchia email non entra più (AAAA-MM-GG). */
export function deactivationDate(confirmedOn: string): string {
  return new Date(utc(confirmedOn) + TRANSITION_DAYS * DAY).toISOString().slice(0, 10);
}

/** Giorno «oggi» dell'anteprima: la conferma più i giorni trascorsi scelti con il controllo. */
export function addDays(day: string, days: number): string {
  return new Date(utc(day) + days * DAY).toISOString().slice(0, 10);
}

export function formatDay(day: string): string {
  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(utc(day)));
}

/**
 * Stato dell'accesso con una vecchia email. L'email del titolare e un'email riattivata restano attive;
 * negli ultimi 3 giorni l'avviso diventa urgente; dal decimo giorno l'accesso è disattivato.
 */
export function transitionStatus(args: { confirmedOn: string; today: string; isOwnerEmail?: boolean; state?: OldEmailState | undefined }): TransitionStatus {
  if (args.isOwnerEmail || args.state?.reactivated) return "attiva";
  const left = daysLeft(args.confirmedOn, args.today);
  if (left === 0) return "disattivata";
  return left <= URGENT_DAYS ? "avviso_urgente" : "avviso";
}

const daysText = (left: number) => (left === 1 ? "tra 1 giorno" : `tra ${left} giorni`);

/** Testo dell'avviso mostrato in alto a chi entra con la vecchia email. */
export function transitionNotice(args: { confirmedOn: string; today: string; ownerEmail: string }): string {
  const left = daysLeft(args.confirmedOn, args.today);
  return `Dal ${formatDay(deactivationDate(args.confirmedOn))} questa email non sarà più attiva (${daysText(left)}). Da ora usa ${args.ownerEmail} per entrare in tutte le tue aziende.`;
}

export function deactivatedNotice(ownerEmail: string): string {
  return `Questa email non è più attiva. Usa ${ownerEmail}`;
}

/** Riga del riepilogo e testo della notifica al fornitore. */
export function transitionSummary(email: string, status: TransitionStatus, left: number): string {
  if (status === "attiva") return `${email} — riattivata`;
  if (status === "disattivata") return `${email} — disattivata`;
  return `${email} — scade ${daysText(left)}`;
}

export function transitionNotification(companyName: string, status: TransitionStatus, left: number): string {
  if (status === "attiva") return `${companyName}: vecchia email riattivata`;
  if (status === "disattivata") return `${companyName}: vecchia email disattivata`;
  return `${companyName}: vecchia email in transizione, scade ${daysText(left)}`;
}

/** La disattivazione è reversibile: riattivare non cancella e non ricrea nulla. */
export function reactivate(state: OldEmailState | undefined): OldEmailState {
  return { ...(state ?? { reactivated: false }), reactivated: true };
}

export function deactivateAgain(state: OldEmailState | undefined): OldEmailState {
  return { ...(state ?? { reactivated: false }), reactivated: false };
}
