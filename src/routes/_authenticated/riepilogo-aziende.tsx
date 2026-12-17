import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { AdminCompaniesSummaryPage } from "@/components/companies/admin-companies-summary-page";
import { parseSummarySearch, type SummarySearch } from "@/lib/admin-companies-summary";

const title = "Riepilogo aziende — Trevi Fruit";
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
  return (
    <AppShell title="Riepilogo aziende" description="Le tue aziende messe insieme, in sola lettura: acquisti, prezzi, prodotti e documenti.">
      <AdminCompaniesSummaryPage search={search} onSearch={(next) => void navigate({ search: next, replace: true })} />
    </AppShell>
  );
}
