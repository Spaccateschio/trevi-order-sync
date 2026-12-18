import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell, DashboardCompanyMenu } from "@/components/app-shell";
import { DocumentsFreshness } from "@/components/documents/documents-freshness";
import { DashboardGrid } from "@/components/navigation/dashboard-grid";
import { activeCompany, companyBuys, useIdentity } from "@/hooks/use-identity";
import { entersAllScope, rememberedAllScope } from "@/lib/company-scope";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Panoramica — Trevi Fruit" }, { name: "description", content: "Accesso alle aree operative e alle impostazioni di Trevi Fruit." }, { property: "og:title", content: "Panoramica — Trevi Fruit" }, { property: "og:description", content: "Accesso alle aree operative e alle impostazioni di Trevi Fruit." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { data: identity } = useIdentity();
  const company = activeCompany(identity);
  const navigate = useNavigate();
  // Ingresso: chi amministra più aziende parte da «Tutte le aziende»; resta su un'azienda solo dopo averla scelta in questa sessione.
  const [stay, setStay] = useState(false);
  useEffect(() => {
    if (!identity) return;
    if (rememberedAllScope(identity.userId, identity.memberships) || entersAllScope(identity.userId, identity.memberships)) void navigate({ to: "/riepilogo-aziende", search: { ambito: "tutte" }, replace: true });
    else setStay(true);
  }, [identity, navigate]);
  const showSummary = Boolean(identity && identity.memberships.length > 1 && identity.memberships.some((membership) => membership.roles.includes("amministratore")));
  // Solo aggiunta: ora dell'ultimo aggiornamento dei documenti dell'azienda attiva, con una richiesta leggera all'ingresso (al massimo una ogni 5 minuti).
  return <AppShell title="Panoramica" description="Scegli l’area in cui vuoi lavorare.">{stay && company ? <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      {showSummary ? <DashboardCompanyMenu /> : <span />}
      {companyBuys(identity) ? <DocumentsFreshness companyIds={[company.companyId]} autoRefresh /> : null}
    </div> : null}{stay ? <DashboardGrid dashboard="main" /> : null}</AppShell>;
}