/**
 * Ambito di lavoro dell'amministratore di più aziende: «tutte» oppure la singola azienda attiva.
 * È solo presentazione e sola lettura: non sostituisce mai l'azienda attiva né decide permessi (li decide il database).
 */
export const ALL_SCOPE = "tutte";
export type ScopeMembership = { companyId: string; roles: readonly string[] };

const SCOPE_KEY = "trevi-fruit-scope";
const FROM_ALL_KEY = "trevi-fruit-from-all";

/** Aziende di cui la persona è amministratore. */
export function adminScopeCompanies<T extends ScopeMembership>(memberships: readonly T[]): T[] {
  return memberships.filter((membership) => membership.roles.includes("amministratore"));
}

/** «Tutte le aziende» esiste solo per chi amministra almeno due aziende. */
export function canUseAllScope(memberships: readonly ScopeMembership[] | null | undefined): boolean {
  return adminScopeCompanies(memberships ?? []).length >= 2;
}

/** Ambito effettivo dall'indirizzo: un valore non valido o non permesso torna alla singola azienda. */
export function isAllScope(param: unknown, memberships: readonly ScopeMembership[] | null | undefined): boolean {
  return param === ALL_SCOPE && canUseAllScope(memberships);
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const local = (): Store | null => (typeof window === "undefined" ? null : window.localStorage);
const session = (): Store | null => (typeof window === "undefined" ? null : window.sessionStorage);

/** Ultimo ambito scelto, ricordato per utente su questo dispositivo. */
export function rememberScope(userId: string, all: boolean, store: Store | null = local()) {
  if (all) store?.setItem(`${SCOPE_KEY}:${userId}`, ALL_SCOPE);
  else store?.removeItem(`${SCOPE_KEY}:${userId}`);
}

export function rememberedAllScope(userId: string, memberships: readonly ScopeMembership[] | null | undefined, store: Store | null = local()): boolean {
  return isAllScope(store?.getItem(`${SCOPE_KEY}:${userId}`), memberships);
}

/**
 * Ingresso: chi amministra almeno due aziende entra sempre su «Tutte le aziende».
 * Resta su una singola azienda solo dopo averla scelta in questa sessione (stessa scheda, stesso utente).
 */
const SESSION_COMPANY_KEY = "trevi-fruit-session-company";
export function markCompanyChosen(userId: string, chosen: boolean, store: Store | null = session()) {
  if (chosen) store?.setItem(SESSION_COMPANY_KEY, userId);
  else store?.removeItem(SESSION_COMPANY_KEY);
}
export function entersAllScope(userId: string, memberships: readonly ScopeMembership[] | null | undefined, store: Store | null = session()): boolean {
  return canUseAllScope(memberships) && store?.getItem(SESSION_COMPANY_KEY) !== userId;
}

/** «← Torna a Tutte le aziende»: visibile solo a chi ha aperto l'azienda partendo dall'ambito «tutte», in questa sessione. */
export function markOpenedFromAll(userId: string, opened: boolean, store: Store | null = session()) {
  if (opened) store?.setItem(`${FROM_ALL_KEY}:${userId}`, "1");
  else store?.removeItem(`${FROM_ALL_KEY}:${userId}`);
}

export function openedFromAll(userId: string, memberships: readonly ScopeMembership[] | null | undefined, store: Store | null = session()): boolean {
  return store?.getItem(`${FROM_ALL_KEY}:${userId}`) === "1" && canUseAllScope(memberships);
}

/** Un colore per azienda dai token del tema: stesso ordine (per nome) nel menu, nel grafico e nelle schede. */
const SCOPE_COLORS = ["var(--chart-1)", "var(--chart-4)", "var(--chart-3)", "var(--chart-2)", "var(--chart-5)"] as const;
export function scopeCompanyColor(index: number): string {
  return SCOPE_COLORS[((index % SCOPE_COLORS.length) + SCOPE_COLORS.length) % SCOPE_COLORS.length] ?? "var(--chart-1)";
}
export function sortScopeCompanies<T>(companies: readonly T[], name: (company: T) => string): T[] {
  return [...companies].sort((a, b) => name(a).localeCompare(name(b), "it", { sensitivity: "base" }) || 0);
}

/** Azienda e colore da mostrare per il filtro dell'ambito amministratore; ID non amministrati equivalgono a «tutte». */
export function selectedAdminScopeCompany<T extends ScopeMembership & { companyName: string }>(memberships: readonly T[], companyId: string | null | undefined): { company: T; color: string } | null {
  if (!companyId) return null;
  const companies = sortScopeCompanies(adminScopeCompanies(memberships), (membership) => membership.companyName);
  const index = companies.findIndex((membership) => membership.companyId === companyId);
  const company = index >= 0 ? companies[index] : undefined;
  return company ? { company, color: scopeCompanyColor(index) } : null;
}

/**
 * Secondo livello dell'ambito: dentro l'azienda, «Tutte le destinazioni» oppure una sola.
 * È solo una scelta di vista ricordata per utente e azienda su questo dispositivo: non decide permessi e non scrive dati.
 */
export const ALL_DESTINATIONS = "tutte";
const DESTINATION_KEY = "trevi-fruit-destination";
const destinationKey = (userId: string, companyId: string) => `${DESTINATION_KEY}:${userId}:${companyId}`;

export function rememberDestination(userId: string, companyId: string, destinationId: string | null, store: Store | null = local()) {
  if (destinationId) store?.setItem(destinationKey(userId, companyId), destinationId);
  else store?.removeItem(destinationKey(userId, companyId));
}

/** Destinazione ricordata, solo se esiste ancora tra quelle dell'azienda: altrimenti si torna a «tutte». */
export function rememberedDestination(userId: string, companyId: string, validIds: readonly string[], store: Store | null = local()): string | null {
  const value = store?.getItem(destinationKey(userId, companyId)) ?? null;
  return value && validIds.includes(value) ? value : null;
}

/** Il secondo livello compare solo quando c'è una scelta vera: almeno due destinazioni con luoghi. */
export function canChooseDestination(destinations: readonly unknown[]): boolean {
  return destinations.length >= 2;
}
