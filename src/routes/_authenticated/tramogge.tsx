import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { HoppersPanel } from "@/components/hoppers/hoppers-panel";
import { activeCompany, companySells, hasRole, useIdentity } from "@/hooks/use-identity";

export const Route = createFileRoute("/_authenticated/tramogge")({
  head: () => ({
    meta: [
      { title: "Tramogge — Trevi Fruit" },
      { name: "description", content: "Porta di lettura e tramogge della linea di preparazione." },
      { property: "og:title", content: "Tramogge — Trevi Fruit" },
      { property: "og:description", content: "Porta di lettura e tramogge della linea di preparazione." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TramoggePage,
});

function TramoggePage() {
  const { data: identity } = useIdentity();
  const companyId = activeCompany(identity)?.companyId;
  const allowed = hasRole(identity, "amministratore") && companySells(identity);
  return (
    <AppShell title="Tramogge">
      {allowed && companyId ? (
        <HoppersPanel companyId={companyId} />
      ) : (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Pagina riservata all'amministratore di un'azienda con il profilo «Vendo» attivo.
        </p>
      )}
    </AppShell>
  );
}
