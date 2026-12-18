import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { EmailChangeSection } from "@/components/account/email-change-section";
import { RoleCapabilitiesSection } from "@/components/company/role-capabilities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { activeCompany, identityQueryKey, useIdentity } from "@/hooks/use-identity";
import { ROLE_INFO } from "@/lib/collaborators";
import { supabase } from "@/integrations/supabase/client";
import { passwordChangeErrorMessage, validateNewPassword } from "@/lib/password-change";
import { validatePhone } from "@/lib/phone";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Account — Trevi Fruit" },
      { name: "description", content: "I tuoi dati personali di accesso a Trevi Fruit." },
      { property: "og:title", content: "Account — Trevi Fruit" },
      { property: "og:description", content: "I tuoi dati personali di accesso a Trevi Fruit." },
    ],
  }),
  component: Account,
});

function Account() {
  const { data: identity } = useIdentity();
  const queryClient = useQueryClient();
  const company = activeCompany(identity);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);

  useEffect(() => {
    setFirstName(identity?.profile?.firstName ?? "");
    setLastName(identity?.profile?.lastName ?? "");
    setPhone(identity?.profile?.phone ?? "");
  }, [identity?.profile?.firstName, identity?.profile?.lastName, identity?.profile?.phone]);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!identity?.userId) return;
    if (!firstName.trim() || !lastName.trim()) {
      toast.error("Inserisci nome e cognome");
      return;
    }
    const checked = validatePhone(phone);
    if ("error" in checked) {
      toast.error(checked.error);
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: checked.value,
      })
      .eq("user_id", identity.userId);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Dati aggiornati");
    queryClient.invalidateQueries({ queryKey: identityQueryKey });
  }

  async function handlePasswordChange(event: React.FormEvent) {
    event.preventDefault();
    const checked = validateNewPassword({
      currentPassword,
      password: newPassword,
      confirm: newPasswordConfirm,
    });
    if ("error" in checked) {
      toast.error(checked.error);
      return;
    }
    if (!identity?.email) {
      toast.error("La sessione non è più valida: riaccendi e riprova");
      return;
    }
    setPasswordBusy(true);
    const { error: verificationError } = await supabase.auth.signInWithPassword({
      email: identity.email,
      password: currentPassword,
    });
    if (verificationError) {
      setPasswordBusy(false);
      setCurrentPassword("");
      toast.error(passwordChangeErrorMessage(verificationError.message));
      return;
    }
    // Il backend vuole la password attuale dentro la richiesta di aggiornamento:
    // senza di essa rifiuta il cambio con un errore in inglese.
    const { error } = await supabase.auth.updateUser({
      password: checked.value,
      current_password: currentPassword,
    });
    setPasswordBusy(false);
    if (error) {
      toast.error(passwordChangeErrorMessage(error.message));
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setNewPasswordConfirm("");
    toast.success("Password aggiornata");
  }

  return (
    <AppShell title="Account" description="I dati della persona che accede.">
      <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:max-w-xl">
        {identity?.userId ? (
          <EmailChangeSection userId={identity.userId} email={identity.email} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Email di accesso: <span className="text-foreground">{identity?.email}</span>
          </p>
        )}
        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="firstName">Nome</Label>
              <Input
                id="firstName"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                autoComplete="given-name"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lastName">Cognome</Label>
              <Input
                id="lastName"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                autoComplete="family-name"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Cellulare</Label>
            <Input
              id="phone"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              autoComplete="tel"
              placeholder="+39 333 1234567"
              maxLength={24}
            />
            <p className="text-xs text-muted-foreground">
              È il numero della persona, diverso dal telefono dell'azienda.
            </p>
          </div>
          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={busy}>
            Salva
          </Button>
        </form>
      </section>

      {company ? (
        <section className="mt-6 rounded-xl border border-border bg-card p-5 shadow-sm sm:max-w-xl">
          <h2 className="font-display text-base font-semibold">I tuoi ruoli</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            In <span className="text-foreground">{company.companyName}</span>:{" "}
            {company.roles.length ? company.roles.map((role) => ROLE_INFO[role].label).join(", ") : "nessun ruolo"}. I ruoli li assegna l'amministratore dell'azienda.
          </p>
          {/* Sola lettura: l'accesso è attivo perché l'azienda compare tra le proprie; il titolare non è noto qui. */}
          <RoleCapabilitiesSection className="mt-3" title="Cosa puoi fare" input={{ roles: company.roles, isOwner: null, status: "attivo", ...company.capabilities }} />
        </section>
      ) : null}

      <section className="mt-6 rounded-xl border border-border bg-card p-5 shadow-sm sm:max-w-xl">
        <h2 className="font-display text-base font-semibold">Password</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Per sicurezza, prima di salvare la nuova password verifichiamo quella attuale.
          L'email di accesso resta la stessa. Dopo il cambio, le altre sedi in cui sei entrato
          vengono scollegate: questo telefono o computer resta attivo.
        </p>
        <form onSubmit={handlePasswordChange} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="currentPassword">Password attuale</Label>
            <PasswordInput
              id="currentPassword"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              disabled={passwordBusy}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newPassword">Nuova password</Label>
            <PasswordInput
              id="newPassword"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newPasswordConfirm">Conferma nuova password</Label>
            <PasswordInput
              id="newPasswordConfirm"
              value={newPasswordConfirm}
              onChange={(e) => setNewPasswordConfirm(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <Button
            type="submit"
            size="lg"
            variant="outline"
            className="w-full sm:w-auto"
            disabled={passwordBusy}
          >
            {passwordBusy ? "Salvataggio…" : "Aggiorna password"}
          </Button>
        </form>
      </section>
    </AppShell>
  );
}
