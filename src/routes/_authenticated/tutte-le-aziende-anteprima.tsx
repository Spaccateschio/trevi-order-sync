import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { AllCompaniesPreview } from "@/components/companies/all-companies-preview";

const title = "Tutte le aziende — anteprima — Trevi Fruit";
const description = "Proposta visiva della vista unica dell'amministratore di più aziende: riepilogo, ordini, saldo e avvisi insieme, con dati di esempio e nessun salvataggio.";

export const Route = createFileRoute("/_authenticated/tutte-le-aziende-anteprima")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <AppShell title="Tutte le aziende — anteprima" description="Riepilogo, ordini, saldo e avvisi delle tue aziende in un'unica pagina, senza cambiare azienda dal menu.">
      <AllCompaniesPreview />
    </AppShell>
  ),
});
