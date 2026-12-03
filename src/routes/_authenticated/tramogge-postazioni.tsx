import { createFileRoute, Link } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { HopperStationsMockup } from "@/components/hoppers/hopper-stations-mockup";
import { activeCompany, companySells, hasRole, useIdentity } from "@/hooks/use-identity";

const TITLE = "Postazioni tramogge (anteprima) — Trevi Fruit";
const DESCRIPTION = "Anteprima con dati finti di postazioni, invio alle tramogge e coda.";

export const Route = createFileRoute("/_authenticated/tramogge-postazioni")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TramoggePostazioniPage,
});

function TramoggePostazioniPage() {
  const { data: identity } = useIdentity();
  const allowed = hasRole(identity, "amministratore") && companySells(identity) && Boolean(activeCompany(identity)?.companyId);
  return (
    <AppShell title="Postazioni tramogge (anteprima)">
      {allowed ? (
        <div className="space-y-4">
          <Link to="/tramogge" className="text-sm font-medium underline underline-offset-4">Torna a Tramogge</Link>
          <HopperStationsMockup />
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Pagina riservata all'amministratore di un'azienda con il profilo «Vendo» attivo.
        </p>
      )}
    </AppShell>
  );
}
