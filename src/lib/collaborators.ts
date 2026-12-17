import type { AppRole } from "@/hooks/use-identity";

/**
 * Regole pure della pagina «Collaboratori». Rispecchiano i controlli di
 * manage_company_collaborator / create_collaborator_invitation solo per
 * mostrare o nascondere i comandi: il database resta l'unica autorità.
 */
export const COLLABORATOR_ROLES: readonly AppRole[] = ["amministratore", "operatore", "trasportatore"];

export const ROLE_INFO: Record<AppRole, { label: string; description: string }> = {
  amministratore: { label: "Amministratore", description: "Tutte le pagine, impostazioni dell'azienda e collaboratori." },
  operatore: { label: "Operatore", description: "Lavoro di tutti i giorni e Preparazione, senza impostazioni." },
  trasportatore: { label: "Trasportatore", description: "Lavoro di tutti i giorni e Consegne, senza impostazioni." },
};

export type CollaboratorStatus = "attivo" | "disattivato" | "revocato";

export type Collaborator = {
  memberId: string;
  userId: string;
  status: CollaboratorStatus;
  firstName: string | null;
  lastName: string | null;
  isOwner: boolean;
  roles: AppRole[];
};

export type InvitationStatus = "in_attesa" | "scaduto" | "accettato" | "revocato" | string;

export type CollaboratorInvitation = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  roles: AppRole[];
  status: InvitationStatus;
  expiresAt: string | null;
  createdAt: string | null;
};

type Row = Record<string, unknown>;
const asRow = (value: unknown): Row => (value && typeof value === "object" && !Array.isArray(value) ? (value as Row) : {});
const asText = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

function asRoles(value: unknown): AppRole[] {
  if (!Array.isArray(value)) return [];
  return COLLABORATOR_ROLES.filter((role) => value.includes(role));
}

export function parseCollaborators(payload: unknown): Collaborator[] {
  const list = asRow(payload)["collaborators"];
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry) => {
    const row = asRow(entry);
    const memberId = asText(row["member_id"]);
    const userId = asText(row["user_id"]);
    if (!memberId || !userId) return [];
    const status = row["status"];
    return [{
      memberId,
      userId,
      status: status === "disattivato" || status === "revocato" ? status : "attivo",
      firstName: asText(row["first_name"]),
      lastName: asText(row["last_name"]),
      isOwner: row["is_owner"] === true,
      roles: asRoles(row["roles"]),
    }];
  });
}

export function parseInvitations(payload: unknown): CollaboratorInvitation[] {
  const list = asRow(payload)["invitations"];
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry) => {
    const row = asRow(entry);
    const id = asText(row["id"]);
    if (!id) return [];
    return [{
      id,
      firstName: asText(row["first_name"]) ?? "",
      lastName: asText(row["last_name"]) ?? "",
      email: asText(row["email"]) ?? "",
      roles: asRoles(row["roles"]),
      status: asText(row["status"]) ?? "in_attesa",
      expiresAt: asText(row["expires_at"]),
      createdAt: asText(row["created_at"]),
    }];
  });
}

/** Il link nasce una sola volta: nel database resta solo l'impronta del codice. */
export function parseInviteToken(payload: unknown): { token: string; email: string; expiresAt: string | null; sendId: string | null; sendToken: string | null } | null {
  const row = asRow(payload);
  const token = asText(row["token"]);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  return { token, email: asText(row["email"]) ?? "", expiresAt: asText(row["expires_at"]), sendId: asText(row["send_id"]), sendToken: asText(row["send_token"]) };
}

export function collaboratorInviteUrl(origin: string, token: string) {
  return `${origin.replace(/\/$/, "")}/invito-collaboratore/${token}`;
}

export function collaboratorName(person: { firstName: string | null; lastName: string | null }) {
  const name = [person.firstName, person.lastName].filter(Boolean).join(" ").trim();
  return name || "Nome non indicato";
}

export type Viewer = { memberId: string; isOwner: boolean };

export function viewerFrom(collaborators: Collaborator[], memberId: string): Viewer {
  return { memberId, isOwner: collaborators.some((c) => c.memberId === memberId && c.isOwner && c.status === "attivo") };
}

export const companyHasOwner = (collaborators: Collaborator[]) => collaborators.some((c) => c.isOwner);

/** Chi ha (o riceverebbe) «Amministratore» è gestito solo dal titolare. */
export function canEditRoles(viewer: Viewer, target: Collaborator) {
  if (target.status !== "attivo") return false;
  return viewer.isOwner || !target.roles.includes("amministratore");
}

/** Ruoli che chi guarda può spuntare o togliere per quella persona. */
export function roleLocked(viewer: Viewer, target: Collaborator, role: AppRole) {
  if (role !== "amministratore") return false;
  return target.isOwner || !viewer.isOwner;
}

export function canToggleStatus(viewer: Viewer, target: Collaborator) {
  if (target.isOwner || target.status === "revocato") return false;
  return viewer.isOwner || !target.roles.includes("amministratore");
}

export function sameRoles(a: AppRole[], b: AppRole[]) {
  return a.length === b.length && COLLABORATOR_ROLES.every((role) => a.includes(role) === b.includes(role));
}

export type InviteForm = { firstName: string; lastName: string; email: string; roles: AppRole[] };

export function inviteFormError(form: InviteForm): string | null {
  const first = form.firstName.trim();
  const last = form.lastName.trim();
  if (!first || first.length > 80) return "Scrivi il nome (massimo 80 caratteri).";
  if (!last || last.length > 80) return "Scrivi il cognome (massimo 80 caratteri).";
  const email = form.email.trim();
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "Scrivi un indirizzo email valido.";
  if (form.roles.length === 0) return "Scegli almeno un ruolo.";
  return null;
}

const MESSAGES: Record<string, string> = {
  COLLAB_AUTH_REQUIRED: "Accedi per continuare.",
  COLLAB_NOT_AUTHORIZED: "Operazione riservata agli amministratori dell'azienda.",
  COLLAB_OWNER_REQUIRED: "Operazione riservata al titolare dell'azienda.",
  COLLAB_OWNER_PROTECTED: "Il titolare resta sempre amministratore e non può essere disattivato.",
  COLLAB_INVALID_ROLES: "Scegli almeno un ruolo valido.",
  COLLAB_INVITE_INVALID_NAME: "Nome e cognome sono obbligatori (massimo 80 caratteri).",
  COLLAB_INVITE_INVALID_EMAIL: "L'indirizzo email non è valido.",
  COLLAB_INVITE_ALREADY_MEMBER: "Questa persona fa già parte dell'azienda.",
  COLLAB_INVITE_ALREADY_PENDING: "Esiste già un invito in attesa per questa email.",
  COLLAB_INVITE_NOT_FOUND: "Invito non trovato.",
  COLLAB_INVITE_NOT_PENDING: "L'invito non è più in attesa.",
  COLLAB_INVITE_RESEND_TOO_SOON: "Attendi un minuto prima di creare un nuovo link.",
  COLLAB_INVITE_RESEND_LIMIT: "Hai raggiunto il limite di 5 nuovi link in 24 ore.",
  COLLAB_INVITE_INVALID: "Questo invito non è valido o è già stato usato.",
  COLLAB_INVITE_EXPIRED: "Questo invito è scaduto: chiedi un nuovo link al titolare.",
  COLLAB_INVITE_EMAIL_NOT_VERIFIED: "Conferma prima il tuo indirizzo email, poi riapri il link.",
  COLLAB_INVITE_EMAIL_MISMATCH: "Hai effettuato l'accesso con un'email diversa da quella invitata.",
  COLLAB_INVITE_INVITER_NOT_OWNER: "Chi ti ha invitato non è più il titolare: chiedi un nuovo invito.",
  COLLAB_INVITE_MEMBER_DEACTIVATED: "Il tuo accesso a questa azienda è stato disattivato: contatta il titolare.",
};

export function collaboratorErrorMessage(error: unknown) {
  const text = error instanceof Error ? error.message : typeof error === "string" ? error : asText(asRow(error)["message"]) ?? "";
  const code = /COLLAB_[A-Z_]+/.exec(text)?.[0];
  return (code && MESSAGES[code]) || "Operazione non riuscita. Riprova.";
}

export const INVITATION_STATUS_LABEL: Record<string, string> = {
  in_attesa: "In attesa",
  scaduto: "Scaduto",
  accettato: "Accettato",
  revocato: "Annullato",
};

export const ALL_COMPANIES = "tutte";

/** Aziende di cui la persona è amministratore; con un filtro, solo quella scelta. Mai aziende in cui non amministra. */
export function shownAdminCompanies<T extends { companyId: string; roles: readonly AppRole[] }>(memberships: readonly T[], filter: string): T[] {
  const admin = memberships.filter((membership) => membership.roles.includes("amministratore"));
  return filter === ALL_COMPANIES ? admin : admin.filter((membership) => membership.companyId === filter);
}
