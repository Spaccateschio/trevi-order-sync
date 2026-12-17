import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Crown, RefreshCw, UserPlus } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RoleCapabilitiesSection } from "@/components/company/role-capabilities";
import { identityQueryKey, useIdentity, type AppRole, type CompanyCapabilities } from "@/hooks/use-identity";
import { supabase } from "@/integrations/supabase/client";
import { sendCollaboratorInviteEmail } from "@/lib/collaborator-invite-email.functions";
import {
  INVITATION_STATUS_LABEL,
  ROLE_INFO,
  canEditRoles,
  canToggleStatus,
  collaboratorErrorMessage,
  collaboratorInviteUrl,
  collaboratorName,
  companyHasOwner,
  inviteFormError,
  parseCollaborators,
  parseInvitations,
  parseInviteToken,
  roleLocked,
  sameRoles,
  viewerFrom,
  type Collaborator,
  type CollaboratorInvitation,
  type Viewer,
} from "@/lib/collaborators";
import { selectableRoles } from "@/lib/role-capabilities";

type InviteLink = { url: string; email: string; expiresAt: string | null; emailSent: boolean | null };

const formatDateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";

/**
 * Collaboratori reali dell'azienda. Legge e scrive solo con le funzioni del
 * database già esistenti, con la sessione di chi è collegato: è il database a
 * decidere chi può fare cosa (titolare, amministratore).
 */
export function CollaboratorsPanel({ memberId }: { memberId: string }) {
  const queryClient = useQueryClient();
  const peopleKey = ["collaborators", memberId] as const;
  const invitesKey = ["collaborator-invitations", memberId] as const;
  // Profilo compra/vende dell'azienda: già caricato con l'identità, nessuna lettura in più.
  const identity = useIdentity();
  const caps: CompanyCapabilities = identity.data?.memberships.find((membership) => membership.memberId === memberId)?.capabilities ?? { buys: false, sells: false };

  const people = useQuery({
    queryKey: peopleKey,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_company_collaborators", { _actor_member_id: memberId });
      if (error) throw new Error(error.message);
      return parseCollaborators(data);
    },
  });
  const invites = useQuery({
    queryKey: invitesKey,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_collaborator_invitations", { _actor_member_id: memberId });
      if (error) throw new Error(error.message);
      return parseInvitations(data);
    },
  });

  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<Collaborator | null>(null);
  const [toggling, setToggling] = useState<Collaborator | null>(null);
  const [revoking, setRevoking] = useState<CollaboratorInvitation | null>(null);
  const [link, setLink] = useState<InviteLink | null>(null);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: peopleKey }),
      queryClient.invalidateQueries({ queryKey: invitesKey }),
      queryClient.invalidateQueries({ queryKey: identityQueryKey }),
    ]);
  };
  const onError = (error: unknown) => toast.error(collaboratorErrorMessage(error));

  const manage = useMutation({
    mutationFn: async (input: { memberId: string; action: "set_roles" | "deactivate" | "reactivate"; roles?: AppRole[] }) => {
      const { error } = await supabase.rpc("manage_company_collaborator", {
        _member_id: input.memberId,
        _action: input.action,
        ...(input.roles ? { _roles: input.roles } : {}),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async (_data, input) => {
      setEditing(null);
      setToggling(null);
      toast.success(input.action === "set_roles" ? "Ruoli aggiornati" : input.action === "deactivate" ? "Accesso disattivato" : "Accesso riattivato");
      await refresh();
    },
    onError,
  });

  const sendEmail = useServerFn(sendCollaboratorInviteEmail);
  /** Mostra subito il link e, intanto, spedisce l'email: se l'invio non riesce il link resta da mandare a mano. */
  const showLink = (payload: unknown) => {
    const parsed = parseInviteToken(payload);
    if (!parsed) return;
    const base = { url: collaboratorInviteUrl(window.location.origin, parsed.token), email: parsed.email, expiresAt: parsed.expiresAt };
    if (!parsed.sendId || !parsed.sendToken) return setLink({ ...base, emailSent: false });
    setLink({ ...base, emailSent: null });
    const settle = (emailSent: boolean) => setLink((current) => (current?.url === base.url ? { ...current, emailSent } : current));
    sendEmail({ data: { sendId: parsed.sendId, sendToken: parsed.sendToken, token: parsed.token } }).then((result) => settle(result.sent), () => settle(false));
  };

  const invite = useMutation({
    mutationFn: async (form: { firstName: string; lastName: string; email: string; roles: AppRole[] }) => {
      const { data, error } = await supabase.rpc("create_collaborator_invitation", {
        _actor_member_id: memberId,
        _first_name: form.firstName.trim(),
        _last_name: form.lastName.trim(),
        _email: form.email.trim(),
        _roles: form.roles,
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (data) => {
      setInviting(false);
      showLink(data);
      await refresh();
    },
    onError,
  });

  const renew = useMutation({
    mutationFn: async (invitationId: string) => {
      const { data, error } = await supabase.rpc("resend_collaborator_invitation", { _actor_member_id: memberId, _invitation_id: invitationId });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (data) => {
      showLink(data);
      await refresh();
    },
    onError,
  });

  const revoke = useMutation({
    mutationFn: async (invitationId: string) => {
      const { error } = await supabase.rpc("revoke_collaborator_invitation", { _actor_member_id: memberId, _invitation_id: invitationId });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setRevoking(null);
      toast.success("Invito annullato");
      await refresh();
    },
    onError,
  });

  if (people.isLoading) return <p className="text-sm text-muted-foreground">Caricamento collaboratori…</p>;
  if (people.isError) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
        {collaboratorErrorMessage(people.error)}{" "}
        <Button variant="link" className="h-auto p-0" onClick={() => void people.refetch()}>Riprova</Button>
      </div>
    );
  }

  const list = people.data ?? [];
  const viewer: Viewer = viewerFrom(list, memberId);
  const hasOwner = companyHasOwner(list);
  const pending = (invites.data ?? []).filter((i) => i.status === "in_attesa" || i.status === "scaduto");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <p className="min-w-0 text-sm text-muted-foreground">
          {viewer.isOwner
            ? "Sei il titolare: puoi invitare persone, cambiare i ruoli e disattivare gli accessi."
            : hasOwner
              ? "Solo il titolare può invitare persone e gestire gli amministratori."
              : "Il titolare di questa azienda non è ancora stato assegnato: gli inviti non sono disponibili."}
        </p>
        {viewer.isOwner ? (
          <Button onClick={() => setInviting(true)} className="shrink-0">
            <UserPlus className="mr-1 h-4 w-4" /> Invita
          </Button>
        ) : null}
      </div>

      <section className="grid gap-3 sm:grid-cols-2">
        {list.map((person) => {
          const editable = canEditRoles(viewer, person);
          const togglable = canToggleStatus(viewer, person);
          return (
            <article key={person.memberId} className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <p className="min-w-0 truncate font-semibold">
                  {collaboratorName(person)}
                  {person.memberId === memberId ? <span className="font-normal text-muted-foreground"> (tu)</span> : null}
                </p>
                <Badge variant={person.status === "attivo" ? "default" : "secondary"} className="shrink-0">
                  {person.status === "attivo" ? "Attivo" : person.status === "disattivato" ? "Disattivato" : "Revocato"}
                </Badge>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {person.isOwner ? (
                  <Badge variant="outline"><Crown className="mr-1 h-3 w-3" /> Titolare</Badge>
                ) : null}
                {person.roles.map((role) => (
                  <Badge key={role} variant="outline">{ROLE_INFO[role].label}</Badge>
                ))}
                {person.roles.length === 0 ? <span className="text-xs text-muted-foreground">Nessun ruolo</span> : null}
              </div>
              <RoleCapabilitiesSection className="mt-3" input={{ roles: person.roles, isOwner: person.isOwner, status: person.status, ...caps }} />
              {editable || togglable ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {editable ? (
                    <Button variant="outline" size="sm" onClick={() => setEditing(person)}>Ruoli</Button>
                  ) : null}
                  {togglable ? (
                    <Button variant="outline" size="sm" onClick={() => setToggling(person)}>
                      {person.status === "attivo" ? "Disattiva" : "Riattiva"}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </article>
          );
        })}
      </section>

      {pending.length > 0 ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Inviti in attesa</h3>
          {pending.map((inv) => (
            <article key={inv.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{collaboratorName(inv)}</p>
                  <p className="truncate text-xs text-muted-foreground">{inv.email}</p>
                </div>
                <Badge variant="secondary" className="shrink-0">{INVITATION_STATUS_LABEL[inv.status] ?? inv.status}</Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {inv.roles.map((role) => ROLE_INFO[role].label).join(", ")}
                {inv.expiresAt ? ` · ${inv.status === "scaduto" ? "scaduto il" : "valido fino al"} ${formatDateTime(inv.expiresAt)}` : ""}
              </p>
              {viewer.isOwner ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" disabled={renew.isPending} onClick={() => renew.mutate(inv.id)}>
                    <RefreshCw className="mr-1 h-4 w-4" /> Reinvia invito
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setRevoking(inv)}>Annulla invito</Button>
                </div>
              ) : null}
            </article>
          ))}
        </section>
      ) : null}

      {inviting ? <InviteDialog caps={caps} busy={invite.isPending} onClose={() => setInviting(false)} onSubmit={(form) => invite.mutate(form)} /> : null}

      {editing ? (
        <RolesDialog
          person={editing}
          viewer={viewer}
          caps={caps}
          busy={manage.isPending}
          onClose={() => setEditing(null)}
          onSave={(roles) => manage.mutate({ memberId: editing.memberId, action: "set_roles", roles })}
        />
      ) : null}

      <AlertDialog open={Boolean(toggling)} onOpenChange={(open) => !open && setToggling(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {toggling?.status === "attivo" ? "Disattivare l'accesso?" : "Riattivare l'accesso?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {toggling ? collaboratorName(toggling) : ""}{" "}
              {toggling?.status === "attivo"
                ? "non potrà più entrare in questa azienda. Nulla viene cancellato e puoi riattivarlo quando vuoi."
                : "tornerà a entrare in questa azienda con i ruoli che aveva."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              disabled={manage.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (toggling) manage.mutate({ memberId: toggling.memberId, action: toggling.status === "attivo" ? "deactivate" : "reactivate" });
              }}
            >
              {toggling?.status === "attivo" ? "Disattiva" : "Riattiva"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(revoking)} onOpenChange={(open) => !open && setRevoking(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Annullare l'invito?</AlertDialogTitle>
            <AlertDialogDescription>Il link inviato a {revoking?.email} smetterà di funzionare.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Indietro</AlertDialogCancel>
            <AlertDialogAction
              disabled={revoke.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (revoking) revoke.mutate(revoking.id);
              }}
            >
              Annulla invito
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={Boolean(link)} onOpenChange={(open) => !open && setLink(null)}>
        <DialogContent className="w-[calc(100vw-1rem)]">
          <DialogHeader>
            <DialogTitle>{link?.emailSent ? "Invito inviato" : link?.emailSent === null ? "Invio dell'invito…" : "Email non partita"}</DialogTitle>
            <DialogDescription>
              {link?.emailSent
                ? `Abbiamo mandato l'invito a ${link.email}. Qui sotto trovi lo stesso link, se vuoi mandarlo anche tu: non sarà più visibile dopo la chiusura.`
                : link?.emailSent === null
                  ? `Stiamo mandando l'invito a ${link.email}.`
                  : `Non siamo riusciti a mandare l'email a ${link?.email ?? ""}. Copia il link e mandalo tu: non sarà più visibile dopo la chiusura.`}
            </DialogDescription>
          </DialogHeader>
          <Input readOnly value={link?.url ?? ""} onFocus={(event) => event.currentTarget.select()} aria-label="Link di invito" />
          <p className="text-xs text-muted-foreground">
            Funziona solo per chi entra con quella email{link?.expiresAt ? `, fino al ${formatDateTime(link.expiresAt)}` : ""}.
          </p>
          <DialogFooter>
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link?.url ?? "");
                  toast.success("Link copiato");
                } catch {
                  toast.error("Copia non riuscita: seleziona il link e copialo a mano.");
                }
              }}
            >
              <Copy className="mr-1 h-4 w-4" /> Copia link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RoleChoices({ value, onChange, locked, choices }: { value: AppRole[]; onChange: (roles: AppRole[]) => void; locked: (role: AppRole) => boolean; choices: readonly AppRole[] }) {
  return (
    <div className="space-y-2">
      {choices.map((role) => (
        <label key={role} className="flex items-start gap-2 text-sm">
          <Checkbox
            checked={value.includes(role)}
            disabled={locked(role)}
            onCheckedChange={(checked) => onChange(checked === true ? [...value.filter((r) => r !== role), role] : value.filter((r) => r !== role))}
          />
          <span>
            <strong>{ROLE_INFO[role].label}</strong>{" "}
            <span className="text-muted-foreground">— {ROLE_INFO[role].description}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

function InviteDialog({ caps, busy, onClose, onSubmit }: { caps: CompanyCapabilities; busy: boolean; onClose: () => void; onSubmit: (form: { firstName: string; lastName: string; email: string; roles: AppRole[] }) => void }) {
  const [form, setForm] = useState<{ firstName: string; lastName: string; email: string; roles: AppRole[] }>({ firstName: "", lastName: "", email: "", roles: ["operatore"] });
  const error = inviteFormError(form);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] w-[calc(100vw-1rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Invita un collaboratore</DialogTitle>
          <DialogDescription>La persona riceve un'email con il link: si registra con quell'indirizzo, sceglie la sua password ed entra nell'azienda. Il link vale 72 ore.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div><Label htmlFor="collab-first">Nome</Label><Input id="collab-first" maxLength={80} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></div>
          <div><Label htmlFor="collab-last">Cognome</Label><Input id="collab-last" maxLength={80} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></div>
          <div><Label htmlFor="collab-email">Email</Label><Input id="collab-email" type="email" maxLength={254} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div>
            <Label>Ruoli</Label>
            <div className="mt-2"><RoleChoices value={form.roles} onChange={(roles) => setForm({ ...form, roles })} locked={() => false} choices={selectableRoles(caps.sells, [])} /></div>
          </div>
          <RoleCapabilitiesSection defaultOpen title="Cosa potrà fare" input={{ roles: form.roles, isOwner: false, status: "attivo", ...caps }} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annulla</Button>
          <Button disabled={busy || Boolean(error)} onClick={() => onSubmit(form)}>Invia invito</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RolesDialog({ person, viewer, caps, busy, onClose, onSave }: { person: Collaborator; viewer: Viewer; caps: CompanyCapabilities; busy: boolean; onClose: () => void; onSave: (roles: AppRole[]) => void }) {
  const [roles, setRoles] = useState<AppRole[]>(person.roles);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] w-[calc(100vw-1rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ruoli di {collaboratorName(person)}</DialogTitle>
          <DialogDescription>
            {person.isOwner ? "Il titolare resta sempre amministratore." : "I ruoli si sommano: scegline almeno uno."}
          </DialogDescription>
        </DialogHeader>
        <RoleChoices value={roles} onChange={setRoles} locked={(role) => roleLocked(viewer, person, role)} choices={selectableRoles(caps.sells, person.roles)} />
        <RoleCapabilitiesSection defaultOpen title="Cosa potrà fare con questi ruoli" input={{ roles, isOwner: person.isOwner, status: person.status, ...caps }} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annulla</Button>
          <Button disabled={busy || roles.length === 0 || sameRoles(roles, person.roles)} onClick={() => onSave(roles)}>Salva</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
