import { createFileRoute, Link } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { HopperTestPanel } from "@/components/hoppers/hopper-test-panel";
import { activeCompany, companySells, hasRole, useIdentity } from "@/hooks/use-identity";

export const Route = createFileRoute("/_authenticated/tramogge-prova")({
  head: () => ({
    meta: [
      { title: "Prova tramogge — Trevi Fruit" },
      { name: "description", content: "Banco di prova: un clic accende la luce e fa suonare la tramoggia scelta." },
      { property: "og:title", content: "Prova tramogge — Trevi Fruit" },
      { property: "og:description", content: "Banco di prova: un clic accende la luce e fa suonare la tramoggia scelta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TramoggeProvaPage,
});

function TramoggeProvaPage() {
  const { data: identity } = useIdentity();
  const companyId = activeCompany(identity)?.companyId;
  const allowed = hasRole(identity, "amministratore") && companySells(identity);
  return (
    <AppShell title="Prova tramogge">
      <div className="space-y-4">
        <Link to="/tramogge" className="text-sm font-medium text-foreground underline underline-offset-4">← Torna a Tramogge</Link>
        {allowed && companyId ? (
          <HopperTestPanel companyId={companyId} />
        ) : (
          <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
            Pagina riservata all'amministratore di un'azienda con il profilo «Vendo» attivo.
          </p>
        )}
      </div>
    </AppShell>
  );
}
