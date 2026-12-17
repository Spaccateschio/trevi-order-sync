import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { LayoutGrid } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DocumentsFreshness } from "@/components/documents/documents-freshness";
import { Button } from "@/components/ui/button";
import { DashboardGrid } from "@/components/navigation/dashboard-grid";
import { activeCompany, companyBuys, useIdentity } from "@/hooks/use-identity";
import { rememberedAllScope } from "@/lib/company-scope";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Panoramica — Trevi Fruit" }, { name: "description", content: "Accesso alle aree operative e alle impostazioni di Trevi Fruit." }, { property: "og:title", content: "Panoramica — Trevi Fruit" }, { property: "og:description", content: "Accesso alle aree operative e alle impostazioni di Trevi Fruit." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { data: identity } = useIdentity();
  const company = activeCompany(identity);
  const navigate = useNavigate();
  // Ambito ricordato: chi ha lasciato l'app su «Tutte le aziende» ci ritorna; aprendo un'azienda il ricordo si azzera.
  useEffect(() => {
    if (identity && rememberedAllScope(identity.userId, identity.memberships)) void navigate({ to: "/riepilogo-aziende", search: { ambito: "tutte" }, replace: true });
  }, [identity, navigate]);
  const showSummary = Boolean(identity && identity.memberships.length > 1 && identity.memberships.some((membership) => membership.roles.includes("amministratore")));
  // Solo aggiunta: ora dell'ultimo aggiornamento dei documenti dell'azienda attiva, con una richiesta leggera all'ingresso (al massimo una ogni 5 minuti).
  return <AppShell title="Panoramica" description="Scegli l’area in cui vuoi lavorare.">{company ? <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      {showSummary ? <Button asChild size="sm" variant="outline" className="h-8 gap-1.5 text-xs"><Link to="/riepilogo-aziende" search={{ ambito: "tutte" }}><LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />Dashboard amministratore</Link></Button> : <span />}
      {companyBuys(identity) ? <DocumentsFreshness companyIds={[company.companyId]} autoRefresh /> : null}
    </div> : null}<DashboardGrid dashboard="main" /></AppShell>;
}