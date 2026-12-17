import { createFileRoute, Link } from "@tanstack/react-router";
import { LayoutGrid } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DocumentsFreshness } from "@/components/documents/documents-freshness";
import { DashboardGrid } from "@/components/navigation/dashboard-grid";
import { activeCompany, companyBuys, useIdentity } from "@/hooks/use-identity";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Panoramica — Trevi Fruit" }, { name: "description", content: "Accesso alle aree operative e alle impostazioni di Trevi Fruit." }, { property: "og:title", content: "Panoramica — Trevi Fruit" }, { property: "og:description", content: "Accesso alle aree operative e alle impostazioni di Trevi Fruit." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { data: identity } = useIdentity();
  const company = activeCompany(identity);
  const showSummary = Boolean(identity && identity.memberships.length > 1 && identity.memberships.some((membership) => membership.roles.includes("amministratore")));
  // Solo aggiunta: ora dell'ultimo aggiornamento dei documenti dell'azienda attiva, con una richiesta leggera all'ingresso (al massimo una ogni 5 minuti).
  return <AppShell title="Panoramica" description="Scegli l’area in cui vuoi lavorare.">{company ? <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      {/* Su telefono non c'è il menu laterale: l'ingresso al riepilogo dell'amministratore con più aziende sta qui. */}
      <span className="min-w-0">{showSummary ? <Link to="/riepilogo-aziende" className="inline-flex min-h-8 items-center gap-1.5 rounded-md text-xs font-medium text-foreground underline-offset-4 hover:underline lg:hidden"><LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />Tutte le aziende</Link> : null}</span>
      {companyBuys(identity) ? <DocumentsFreshness companyIds={[company.companyId]} autoRefresh /> : null}
    </div> : null}<DashboardGrid dashboard="main" /></AppShell>;
}