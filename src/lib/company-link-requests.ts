/**
 * Regole pure dell'anteprima «conferma delle aziende» (lato cliente) e del ritorno al fornitore.
 * Solo dati di esempio: nessuna lettura o scrittura, servono a mostrare il comportamento futuro.
 */
export type LinkCompanyStatus = "in_attesa" | "in_attesa_amministratore" | "confermata" | "rifiutata";

export const REFUSAL_REASONS = [
  { key: "non_mia", label: "Non è la mia azienda" },
  { key: "fornitore_sconosciuto", label: "Non conosco questo fornitore" },
  { key: "email_sbagliata", label: "L'email è sbagliata" },
  { key: "altro", label: "Altro" },
] as const;
export type RefusalReason = (typeof REFUSAL_REASONS)[number]["key"];
export type Refusal = { reason: RefusalReason; note: string };

export type LinkRequestCompany = {
  id: string;
  name: string;
  vat: string | null;
  /** Email dell'amministratore che usa già l'azienda, se c'è. */
  currentAdminEmail: string | null;
  status: LinkCompanyStatus;
  refusal: Refusal | null;
  /** Chi ha deciso: il nuovo titolare o l'amministratore attuale. */
  decidedBy: "titolare" | "amministratore" | null;
  /** Giorno della conferma (AAAA-MM-GG): da qui partono i 10 giorni delle vecchie email. */
  decidedOn: string | null;
};

export type LinkRequest = {
  ownerEmail: string;
  supplierName: string;
  companies: LinkRequestCompany[];
  /** Messaggio facoltativo del cliente per il fornitore. */
  message: string;
  answered: boolean;
};

export type CompanyChoice = { accepted: boolean; reason: RefusalReason | ""; note: string };

const norm = (email: string) => email.trim().toLowerCase();

export function createLinkRequest(
  ownerEmail: string,
  supplierName: string,
  companies: readonly { id: string; name: string; vat: string | null; currentAdminEmail: string | null }[],
): LinkRequest {
  return {
    ownerEmail: norm(ownerEmail),
    supplierName,
    message: "",
    answered: false,
    companies: companies.map((company) => ({
      ...company,
      currentAdminEmail: company.currentAdminEmail ? norm(company.currentAdminEmail) : null,
      status: "in_attesa",
      refusal: null,
      decidedBy: null,
      decidedOn: null,
    })),
  };
}

/** Un'azienda che ha già un amministratore con un'altra email non si conferma dalla sola email nuova. */
export function needsCurrentAdmin(company: Pick<LinkRequestCompany, "currentAdminEmail">, ownerEmail: string): boolean {
  return Boolean(company.currentAdminEmail) && norm(company.currentAdminEmail!) !== norm(ownerEmail);
}

/** Aziende su cui il nuovo titolare può decidere da solo e che aspettano ancora una risposta. */
export function ownerDecidable(request: LinkRequest): LinkRequestCompany[] {
  return request.companies.filter((company) => company.status === "in_attesa" && !needsCurrentAdmin(company, request.ownerEmail));
}

/** Motivo obbligatorio per chi rifiuta; con «Altro» serve anche la nota. Restituisce l'errore, o null. */
export function refusalError(choice: Pick<CompanyChoice, "reason" | "note">): string | null {
  if (!choice.reason) return "Scegli il motivo";
  if (choice.reason === "altro" && !choice.note.trim()) return "Con «Altro» scrivi una nota";
  return null;
}

/** Errori per azienda della risposta del titolare: solo le aziende a cui ha tolto la spunta. */
export function validateResponse(request: LinkRequest, choices: Record<string, CompanyChoice>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const company of ownerDecidable(request)) {
    const choice = choices[company.id];
    if (!choice || choice.accepted) continue;
    const error = refusalError(choice);
    if (error) errors[company.id] = error;
  }
  return errors;
}

/** «Conferma N aziende», oppure «Rifiuta tutte» quando non resta nessuna spunta. */
export function submitLabel(request: LinkRequest, choices: Record<string, CompanyChoice>): string {
  const decidable = ownerDecidable(request);
  if (decidable.length === 0) return "Invia agli amministratori attuali";
  const accepted = decidable.filter((company) => choices[company.id]?.accepted ?? true).length;
  if (accepted === 0) return "Rifiuta tutte";
  return `Conferma ${accepted} ${accepted === 1 ? "azienda" : "aziende"}`;
}

/** Risposta del nuovo titolare: decide le sue aziende, le altre passano all'amministratore attuale. */
export function applyCustomerResponse(
  request: LinkRequest,
  choices: Record<string, CompanyChoice>,
  message: string,
  today: string,
): LinkRequest {
  if (Object.keys(validateResponse(request, choices)).length) return request;
  return {
    ...request,
    message: message.trim(),
    answered: true,
    companies: request.companies.map((company): LinkRequestCompany => {
      if (company.status !== "in_attesa") return company;
      if (needsCurrentAdmin(company, request.ownerEmail)) return { ...company, status: "in_attesa_amministratore" };
      const choice = choices[company.id];
      if (!choice || choice.accepted) return { ...company, status: "confermata", decidedBy: "titolare", decidedOn: today };
      return { ...company, status: "rifiutata", decidedBy: "titolare", decidedOn: today, refusal: { reason: choice.reason as RefusalReason, note: choice.note.trim() } };
    }),
  };
}

/** Decisione dell'amministratore attuale sulla sua azienda: approva, o rifiuta con motivo. */
export function applyAdminDecision(
  request: LinkRequest,
  companyId: string,
  decision: { approve: boolean; reason: RefusalReason | ""; note: string },
  today: string,
): LinkRequest {
  if (!decision.approve && refusalError(decision)) return request;
  return {
    ...request,
    companies: request.companies.map((company): LinkRequestCompany => {
      if (company.id !== companyId || !needsCurrentAdmin(company, request.ownerEmail)) return company;
      if (company.status !== "in_attesa" && company.status !== "in_attesa_amministratore") return company;
      return decision.approve
        ? { ...company, status: "confermata", decidedBy: "amministratore", decidedOn: today, refusal: null }
        : { ...company, status: "rifiutata", decidedBy: "amministratore", decidedOn: today, refusal: { reason: decision.reason as RefusalReason, note: decision.note.trim() } };
    }),
  };
}

export function refusalText(refusal: Refusal): string {
  const label = REFUSAL_REASONS.find((item) => item.key === refusal.reason)?.label ?? "Altro";
  return refusal.note ? `${label}: "${refusal.note}"` : label;
}

export const LINK_STATUS_LABELS: Record<LinkCompanyStatus, string> = {
  in_attesa: "In attesa",
  in_attesa_amministratore: "In attesa dell'amministratore attuale",
  confermata: "Confermata",
  rifiutata: "Rifiutata",
};

/** Testo della notifica che arriva al fornitore per un'azienda. */
export function notificationText(company: LinkRequestCompany): string {
  if (company.status === "confermata") return `${company.name}: confermata`;
  if (company.status === "rifiutata") return `${company.name}: rifiutata${company.refusal ? ` — ${refusalText(company.refusal)}` : ""}`;
  if (company.status === "in_attesa_amministratore") return `${company.name}: in attesa dell'amministratore attuale (${company.currentAdminEmail})`;
  return `${company.name}: in attesa`;
}

/** Finché un'azienda non è confermata non risulta collegata né entra nel gruppo colorato. */
export function confirmedIds(request: LinkRequest): string[] {
  return request.companies.filter((company) => company.status === "confermata").map((company) => company.id);
}

/** Vecchie email in transizione: aziende confermate che avevano un amministratore con un'altra email. */
export function transitionEmails(request: LinkRequest): { email: string; companyId: string; companyName: string; confirmedOn: string }[] {
  return request.companies
    .filter((company) => company.status === "confermata" && company.decidedOn && needsCurrentAdmin(company, request.ownerEmail))
    .map((company) => ({ email: company.currentAdminEmail!, companyId: company.id, companyName: company.name, confirmedOn: company.decidedOn! }));
}
