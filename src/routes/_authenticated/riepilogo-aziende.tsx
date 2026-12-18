import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { AppShell } from "@/components/app-shell";
import { AdminCompaniesSummaryPage } from "@/components/companies/admin-companies-summary-page";
import { useIdentity } from "@/hooks/use-identity";
import { canUseAllScope, isAllScope, selectedAdminScopeCompany } from "@/lib/company-scope";
import { parseSummarySearch, type SummarySearch } from "@/lib/admin-companies-summary";

const title = "Dashboard amministratore — Trevi Fruit";
const description = "Acquisti, prezzi, prodotti e documenti delle tue aziende messi insieme, in sola lettura.";

export const Route = createFileRoute("/_authenticated/riepilogo-aziende")({
  validateSearch: (search: Record<string, unknown>): SummarySearch => parseSummarySearch(search),
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

function Page() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/riepilogo-aziende" });
  const { data: identity } = useIdentity();
  const canAll = canUseAllScope(identity?.memberships);
  const sectionTitle = search.sezione === "spese" ? "Spese e acquisti" : search.sezione === "liste" ? "Liste e inventari" : search.sezione === "attivita" ? "Chi ha fatto cosa" : search.sezione === "movimenti" ? "Movimenti" : null;
  const selectedScope = isAllScope(search.ambito, identity?.memberships) ? selectedAdminScopeCompany(identity?.memberships ?? [], search.azienda) : null;
  const selectedName = selectedScope?.company.companyName;
  const baseTitle = sectionTitle ?? (canAll ? "Dashboard amministratore" : "Riepilogo aziende");
  const pageTitle = selectedName ? (sectionTitle ? `${sectionTitle} · ${selectedName}` : selectedName) : baseTitle;
  const pageDescription = selectedName ? "Vista di sola lettura di questa azienda." : sectionTitle ? "Tutte le aziende che amministri, in sola lettura." : "Le tue aziende messe insieme, in sola lettura: spese, prezzi, prodotti e documenti.";
  // La Panoramica dell'amministratore vive nell'ambito «Tutte le aziende»: i vecchi collegamenti senza ambito lo ricevono qui.
  useEffect(() => {
    if (canAll && !search.ambito) void navigate({ search: { ...search, ambito: "tutte" }, replace: true });
  }, [canAll, search, navigate]);
  return (
    <AppShell title={pageTitle} description={pageDescription}>
      <AdminCompaniesSummaryPage search={search} onSearch={(next) => {
        const filtersChanged = next.azienda !== search.azienda || next.dal !== search.dal || next.al !== search.al || next.sezione !== search.sezione;
        const { cursore: _drop, ...withoutCursor } = next;
        void navigate({ search: filtersChanged ? withoutCursor : next });
      }} />
    </AppShell>
  );
}
