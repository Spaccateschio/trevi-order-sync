import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/crea-accesso")({
  ssr: false,
  validateSearch: (
    search: Record<string, unknown>,
  ): { r?: string | undefined; t?: string | undefined } => ({
    r: typeof search["r"] === "string" ? search["r"] : undefined,
    t: typeof search["t"] === "string" ? search["t"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Crea il tuo accesso — Trevi Fruit" },
      {
        name: "description",
        content: "Scegli la password per l'accesso che il tuo fornitore ha associato alle tue aziende.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Crea il tuo accesso — Trevi Fruit" },
      {
        property: "og:description",
        content: "Scegli la password per l'accesso che il tuo fornitore ha associato alle tue aziende.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CreateAccessPage,
});

type AccessPreview = {
  status: "ok" | "non_valido" | "scaduto";
  email: string;
  sellerName: string;
  companies: string[];
  hasAccount: boolean;
  pending: number;
};

/** Il link è l'unica prova della richiesta: una risposta sconosciuta non diventa mai «ok». */
function parsePreview(value: unknown): AccessPreview {
  const row = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const status = row["status"];
  const companies = Array.isArray(row["companies"]) ? (row["companies"] as unknown[]) : [];
  return {
    status: status === "ok" || status === "scaduto" ? status : "non_valido",
    email: typeof row["email"] === "string" ? row["email"] : "",
    sellerName: typeof row["sellerName"] === "string" ? row["sellerName"] : "Il tuo fornitore",
    companies: companies.filter((name): name is string => typeof name === "string"),
    hasAccount: row["hasAccount"] === true,
    pending: typeof row["pending"] === "number" ? row["pending"] : 0,
  };
}

function CreateAccessPage() {
  const { r, t } = Route.useSearch();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const preview = useQuery({
    queryKey: ["customer-link-access", r ?? "", t ?? ""],
    enabled: Boolean(r && t),
    queryFn: async () => {
      const requestId = r;
      const token = t;
      if (!requestId || !token) throw new Error("Link incompleto");
      const { data, error } = await supabase.rpc("customer_link_access_preview", {
        _request_id: requestId,
        _token: token,
      });
      if (error) throw new Error(error.message);
      return parsePreview(data);
    },
  });

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const data = preview.data;
    if (!data || data.status !== "ok" || !data.email) return;
    if (!firstName.trim() || !lastName.trim()) {
      toast.error("Inserisci nome e cognome");
      return;
    }
    if (password.length < 8) {
      toast.error("La password deve avere almeno 8 caratteri");
      return;
    }
    if (password !== passwordConfirm) {
      toast.error("Le due password non coincidono");
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.signUp({
        email: data.email,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { first_name: firstName.trim(), last_name: lastName.trim() },
        },
      });
      if (error) throw error;
      setSentTo(data.email);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Operazione non riuscita";
      toast.error(
        message === "User already registered"
          ? "Questa email ha già un accesso: accedi e apri la Dashboard"
          : message,
      );
    } finally {
      setBusy(false);
    }
  }

  const data = preview.data;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-4 py-8">
      <BrandMark />
      <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
        {!r || !t ? (
          <>
            <h1 className="font-display text-lg font-semibold">Link non valido</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Il pulsante dell'email è incompleto. Chiedi al fornitore di reinviare la richiesta.
            </p>
          </>
        ) : preview.isLoading ? (
          <p className="text-sm text-muted-foreground">Controllo la richiesta…</p>
        ) : !data || data.status === "non_valido" ? (
          <>
            <h1 className="font-display text-lg font-semibold">Link non valido</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Questo link è stato già usato, annullato o sostituito. Chiedi al fornitore di
              reinviare la richiesta.
            </p>
          </>
        ) : data.status === "scaduto" ? (
          <>
            <h1 className="font-display text-lg font-semibold">Richiesta scaduta</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Chiedi al fornitore di reinviare la richiesta di associazione.
            </p>
          </>
        ) : sentTo ? (
          <div className="text-center">
            <h1 className="font-display text-lg font-semibold">Controlla la tua email</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Abbiamo inviato un link di conferma a <strong>{sentTo}</strong>. Aprilo per attivare
              l'accesso.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Poi apri la Dashboard e conferma le aziende che sono tue.
            </p>
            <Button asChild className="mt-5 w-full">
              <Link to="/dashboard">Apri la Dashboard</Link>
            </Button>
          </div>
        ) : data.hasAccount ? (
          <>
            <h1 className="font-display text-lg font-semibold">Hai già un accesso</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              L'email <strong>{data.email}</strong> è già registrata. Accedi e apri la Dashboard
              per confermare le aziende proposte da {data.sellerName}.
            </p>
            <Button asChild className="mt-4 w-full">
              <Link to="/auth">Accedi</Link>
            </Button>
          </>
        ) : (
          <>
            <h1 className="font-display text-lg font-semibold">Crea il tuo accesso</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {data.sellerName} ha proposto di associare {data.pending === 1 ? "1 azienda" : `${data.pending} aziende`}.
              Scegli la password per l'email <strong>{data.email}</strong>.
            </p>
            {data.companies.length > 0 ? (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {data.companies.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
                <Label htmlFor="password">Password</Label>
                <PasswordInput
                  id="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="passwordConfirm">Ripeti la password</Label>
                <PasswordInput
                  id="passwordConfirm"
                  required
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  autoComplete="new-password"
                />
              </div>

              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Creo l'accesso…" : "Crea il tuo accesso"}
              </Button>
            </form>

            <p className="mt-3 text-xs text-muted-foreground">
              Dopo la creazione ricevi un'email per confermare l'indirizzo: solo allora l'accesso
              si attiva e puoi confermare le aziende nella Dashboard.
            </p>
          </>
        )}
      </section>
    </main>
  );
}
