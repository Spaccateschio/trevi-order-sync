import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { AdminOverviewPreview } from "@/components/locations/admin-overview-preview";
import { parseOverviewSearch, type OverviewSearch } from "@/lib/admin-overview-preview";

const title = "Amministratore di più locali — anteprima — Trevi Fruit";
const description = "Proposta visiva della panoramica dell'amministratore di più aziende e locali e dello spazio di lavoro del singolo locale, con dati di esempio e nessun salvataggio.";

export const Route = createFileRoute("/_authenticated/amministratore-anteprima")({
  validateSearch: (search: Record<string, unknown>): OverviewSearch => parseOverviewSearch(search),
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <AppShell title="Amministratore di più locali — anteprima">
      <AdminOverviewPreview />
    </AppShell>
  ),
});
