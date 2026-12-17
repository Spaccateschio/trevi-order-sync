import { describe, expect, it } from "vitest";

import {
  canEditRoles,
  canToggleStatus,
  collaboratorErrorMessage,
  collaboratorInviteUrl,
  companyHasOwner,
  inviteFormError,
  parseCollaborators,
  parseInviteToken,
  parseInvitations,
  roleLocked,
  sameRoles,
  viewerFrom,
  type Collaborator,
} from "./collaborators";

const person = (over: Partial<Collaborator>): Collaborator => ({
  memberId: "m", userId: "u", status: "attivo", firstName: "Anna", lastName: "Rossi", isOwner: false, roles: ["operatore"], ...over,
});
const owner = person({ memberId: "own", isOwner: true, roles: ["amministratore"] });
const admin = person({ memberId: "adm", roles: ["amministratore"] });
const operator = person({ memberId: "op" });
const all = [owner, admin, operator];
const asOwner = viewerFrom(all, "own");
const asAdmin = viewerFrom(all, "adm");

describe("collaboratori: chi può fare cosa", () => {
  it("riconosce il titolare solo dalla riga del database", () => {
    expect(asOwner.isOwner).toBe(true);
    expect(asAdmin.isOwner).toBe(false);
    expect(companyHasOwner(all)).toBe(true);
    expect(companyHasOwner([admin, operator])).toBe(false);
  });

  it("il titolare non si disattiva mai e resta sempre amministratore", () => {
    expect(canToggleStatus(asOwner, owner)).toBe(false);
    expect(canToggleStatus(asAdmin, owner)).toBe(false);
    expect(roleLocked(asOwner, owner, "amministratore")).toBe(true);
  });

  it("solo il titolare gestisce gli altri amministratori", () => {
    expect(canEditRoles(asOwner, admin)).toBe(true);
    expect(canToggleStatus(asOwner, admin)).toBe(true);
    expect(canEditRoles(asAdmin, admin)).toBe(false);
    expect(canToggleStatus(asAdmin, admin)).toBe(false);
    expect(roleLocked(asAdmin, operator, "amministratore")).toBe(true);
    expect(roleLocked(asOwner, operator, "amministratore")).toBe(false);
  });

  it("un amministratore gestisce operatori e trasportatori", () => {
    expect(canEditRoles(asAdmin, operator)).toBe(true);
    expect(canToggleStatus(asAdmin, operator)).toBe(true);
    expect(roleLocked(asAdmin, operator, "trasportatore")).toBe(false);
  });

  it("chi è disattivato si può solo riattivare", () => {
    const off = person({ status: "disattivato" });
    expect(canEditRoles(asOwner, off)).toBe(false);
    expect(canToggleStatus(asOwner, off)).toBe(true);
  });

  it("confronta i ruoli senza badare all'ordine", () => {
    expect(sameRoles(["operatore", "trasportatore"], ["trasportatore", "operatore"])).toBe(true);
    expect(sameRoles(["operatore"], ["trasportatore"])).toBe(false);
  });
});

describe("collaboratori: dati e inviti", () => {
  it("legge la risposta del database e scarta ruoli sconosciuti", () => {
    const list = parseCollaborators({ collaborators: [
      { member_id: "a", user_id: "u1", status: "attivo", first_name: "A", last_name: null, is_owner: true, roles: ["amministratore", "cassiere"] },
      { user_id: "senza-id" },
    ] });
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ memberId: "a", isOwner: true, roles: ["amministratore"] });
    expect(parseCollaborators(null)).toEqual([]);
    expect(parseInvitations({ invitations: [{ id: "i", email: "x@y.it", roles: ["operatore"], status: "scaduto" }] })[0]).toMatchObject({ status: "scaduto", roles: ["operatore"] });
  });

  it("accetta solo un codice di invito nel formato del database", () => {
    const token = "a".repeat(64);
    expect(parseInviteToken({ token, email: "x@y.it" })).toMatchObject({ token, email: "x@y.it" });
    expect(parseInviteToken({ token: "corto" })).toBeNull();
    expect(collaboratorInviteUrl("https://suitefficio.com/", token)).toBe(`https://suitefficio.com/invito-collaboratore/${token}`);
  });

  it("controlla il modulo di invito come il database", () => {
    const ok = { firstName: "Anna", lastName: "Rossi", email: "anna@esempio.it", roles: ["operatore" as const] };
    expect(inviteFormError(ok)).toBeNull();
    expect(inviteFormError({ ...ok, firstName: " " })).not.toBeNull();
    expect(inviteFormError({ ...ok, lastName: "x".repeat(81) })).not.toBeNull();
    expect(inviteFormError({ ...ok, email: "anna@esempio" })).not.toBeNull();
    expect(inviteFormError({ ...ok, roles: [] })).not.toBeNull();
  });

  it("traduce gli errori del database senza mostrare codici", () => {
    expect(collaboratorErrorMessage(new Error("COLLAB_OWNER_REQUIRED"))).toBe("Operazione riservata al titolare dell'azienda.");
    expect(collaboratorErrorMessage({ message: "COLLAB_INVITE_ALREADY_PENDING" })).toContain("in attesa");
    expect(collaboratorErrorMessage(new Error("boom"))).toBe("Operazione non riuscita. Riprova.");
  });
});

describe("collaboratori di più aziende", () => {
  const memberships = [
    { companyId: "a", roles: ["amministratore"] as const },
    { companyId: "b", roles: ["operatore"] as const },
    { companyId: "c", roles: ["operatore", "amministratore"] as const },
  ];
  it("mostra tutte e sole le aziende amministrate", async () => {
    const { ALL_COMPANIES, shownAdminCompanies } = await import("./collaborators");
    expect(shownAdminCompanies(memberships, ALL_COMPANIES).map((m) => m.companyId)).toEqual(["a", "c"]);
    expect(shownAdminCompanies(memberships, "c").map((m) => m.companyId)).toEqual(["c"]);
    expect(shownAdminCompanies(memberships, "b")).toEqual([]);
  });
});

describe("ricevute dell'invito per l'email", () => {
  it("conserva le ricevute dell'invio solo insieme a un codice valido", async () => {
    const { parseInviteToken } = await import("./collaborators");
    const token = "a".repeat(64);
    expect(parseInviteToken({ token, email: "x@y.it", send_id: "s1", send_token: "b".repeat(64) })).toMatchObject({ sendId: "s1", sendToken: "b".repeat(64) });
    expect(parseInviteToken({ token: "corto", send_id: "s1", send_token: "b".repeat(64) })).toBeNull();
  });
});
