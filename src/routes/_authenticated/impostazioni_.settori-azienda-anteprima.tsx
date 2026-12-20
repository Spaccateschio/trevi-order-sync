import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { CompanySectorsPreview } from "@/components/settings-mockup/company-sectors-preview";

const title = "Settori dell’azienda — anteprima — Suitefficio";
const description = "Anteprima con dati finti dei settori aziendali di acquisto e vendita, collegati a categorie e sottocategorie; nessun dato viene salvato.";

export const Route = createFileRoute("/_authenticated/impostazioni_/settori-azienda-anteprima")({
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
  component: () => (
    <AppShell title="Settori dell’azienda" description="Anteprima con dati finti: nessuna impostazione reale viene modificata.">
      <CompanySectorsPreview />
    </AppShell>
  ),
});
