import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { identityQueryKey, useIdentity, type AppRole } from "@/hooks/use-identity";
import { supabase } from "@/integrations/supabase/client";
import { COLLABORATOR_ROLES, ROLE_INFO, collaboratorErrorMessage } from "@/lib/collaborators";

export const Route = createFileRoute("/invito-collaboratore/$token")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Invito a collaborare — Trevi Fruit" },
      { name: "description", content: "Accetta l'invito del titolare ed entra nell'azienda come collaboratore." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Invito a collaborare — Trevi Fruit" },
      { property: "og:description", content: "Accetta l'invito del titolare ed entra nell'azienda come collaboratore." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CollaboratorInvitePage,
});

type Preview = { status: "in_attesa" | "scaduto" | "non_valido"; companyName: string; firstName: string; roles: AppRole[]; emailHint: string };

function parsePreview(value: unknown): Preview {
  const row = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const status = row["status"];
  const roles = Array.isArray(row["roles"]) ? (row["roles"] as unknown[]) : [];
  return {
    status: status === "in_attesa" || status === "scaduto" ? status : "non_valido",
    companyName: typeof row["company_name"] === "string" ? row["company_name"] : "",
    firstName: typeof row["first_name"] === "string" ? row["first_name"] : "",
    roles: COLLABORATOR_ROLES.filter((role) => roles.includes(role)),
    emailHint: typeof row["email_hint"] === "string" ? row["email_hint"] : "",
  };
}

function CollaboratorInvitePage() {
  const { token } = Route.useParams();
  const { data: identity, isLoading: identityLoading } = useIdentity();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const preview = useQuery({
    queryKey: ["collaborator-invitation-preview", token],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("preview_collaborator_invitation", { _token: token });
      if (error) throw new Error(error.message);
      return parsePreview(data);
    },
  });

  const accept = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("accept_collaborator_invitation", { _token: token });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Benvenuto: ora fai parte dell'azienda");
      await queryClient.invalidateQueries({ queryKey: identityQueryKey });
      await navigate({ to: "/dashboard" });
    },
    onError: (error) => toast.error(collaboratorErrorMessage(error)),
  });

  const data = preview.data;
  const signedIn = Boolean(identity);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-4 py-8">
      <BrandMark />
      <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
        {preview.isLoading || identityLoading ? (
          <p className="text-sm text-muted-foreground">Controllo dell'invito…</p>
        ) : !data || data.status === "non_valido" ? (
          <>
            <h1 className="font-display text-lg font-semibold">Invito non valido</h1>
            <p className="mt-2 text-sm text-muted-foreground">Il link è stato già usato, annullato o sostituito. Chiedi un nuovo link al titolare.</p>
          </>
        ) : data.status === "scaduto" ? (
          <>
            <h1 className="font-display text-lg font-semibold">Invito scaduto</h1>
            <p className="mt-2 text-sm text-muted-foreground">Chiedi al titolare di {data.companyName} un nuovo link.</p>
          </>
        ) : (
          <>
            <h1 className="font-display text-lg font-semibold">
              {data.firstName ? `${data.firstName}, sei` : "Sei"} stato invitato in {data.companyName}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Ruoli: {data.roles.map((role) => ROLE_INFO[role].label).join(", ")}. L'invito vale solo per l'email {data.emailHint}.
            </p>
            {signedIn ? (
              <Button className="mt-4 w-full" disabled={accept.isPending} onClick={() => accept.mutate()}>
                Accetta ed entra
              </Button>
            ) : (
              <>
                <p className="mt-3 text-sm">
                  Accedi o registrati con quella email (senza creare una nuova azienda), poi riapri questo link.
                </p>
                <Button asChild className="mt-4 w-full">
                  <Link to="/auth">Accedi o registrati</Link>
                </Button>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}
