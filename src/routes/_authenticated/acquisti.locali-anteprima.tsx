import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { SitesPreview } from "@/components/locations/sites-preview";

const title = "Locali e più aziende — anteprima — Trevi Fruit";
const description = "Proposta visiva di locali, più aziende, collaboratori per locale e abbinamento a Danea, con dati di esempio e nessun salvataggio.";

export const Route = createFileRoute("/_authenticated/acquisti/locali-anteprima")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <AppShell title="Locali e aziende — anteprima">
      <SitesPreview />
    </AppShell>
  ),
});
