import { createFileRoute, Link } from "@tanstack/react-router";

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
        <div className="space-y-4">
          <p className="rounded-xl border border-dashed border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            Ogni scheda è una postazione: il preparatore la sceglie dal proprio dispositivo nella pagina Preparazione.{" "}
            <Link to="/tramogge-postazioni" className="font-medium text-foreground underline underline-offset-4">Prova le regole con dati finti</Link>
          </p>
          <Link to="/tramogge-prova" className="inline-flex items-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground shadow-xs hover:bg-accent hover:text-accent-foreground">
            Prova tramogge: luce e suono
          </Link>
          <HoppersPanel companyId={companyId} />
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Pagina riservata all'amministratore di un'azienda con il profilo «Vendo» attivo.
        </p>
      )}
    </AppShell>
  );
}
