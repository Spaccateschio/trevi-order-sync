import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { AppShell } from "@/components/app-shell";
import { DocumentsFreshness } from "@/components/documents/documents-freshness";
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
  // Filtrare su un'azienda non è «entrarci»: il titolo resta quello dell'amministratore.
  const pageTitle = baseTitle;
  const pageDescription = selectedName ? "Vista di sola lettura di questa azienda." : sectionTitle ? "Tutte le aziende che amministri, in sola lettura." : "Le tue aziende messe insieme, in sola lettura: spese, prezzi, prodotti e documenti.";
  const adminIds = (identity?.memberships ?? []).filter((membership) => membership.roles.includes("amministratore")).map((membership) => membership.companyId);
  const shownIds = search.azienda && adminIds.includes(search.azienda) ? [search.azienda] : adminIds;
  // Le spiegazioni della pagina stanno tutte nella «i» accanto al titolo.
  const scopeNote = adminIds.length > 1 ? (selectedName ? `Stai guardando solo ${selectedName}. Per lavorare dentro l'azienda aprila.` : sectionTitle ? "Solo consultazione: nessuna modifica alle aziende, agli ordini o alle quantità." : "In questo ambito il menu è quello dell'amministratore: niente Acquisti, B2B o Vendite di una sola azienda. Per lavorare dentro un'azienda tocca il suo nome e trovi la struttura di sempre.") : null;
  // La Panoramica dell'amministratore vive nell'ambito «Tutte le aziende»: i vecchi collegamenti senza ambito lo ricevono qui.
  useEffect(() => {
    if (canAll && !search.ambito) void navigate({ search: { ...search, ambito: "tutte" }, replace: true });
  }, [canAll, search, navigate]);
  return (
    <AppShell title={pageTitle} description={scopeNote ? `${pageDescription}\n\n${scopeNote}` : pageDescription} descriptionInInfo compact {...(!sectionTitle && shownIds.length ? { actions: <DocumentsFreshness companyIds={shownIds} className="ml-auto shrink-0 text-[11px] sm:text-xs lg:ml-0" /> } : {})}>
      <AdminCompaniesSummaryPage search={search} onSearch={(next) => {
        const filtersChanged = next.azienda !== search.azienda || next.dal !== search.dal || next.al !== search.al || next.sezione !== search.sezione;
        const { cursore: _drop, ...withoutCursor } = next;
        void navigate({ search: filtersChanged ? withoutCursor : next });
      }} />
    </AppShell>
  );
}
