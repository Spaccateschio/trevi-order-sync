import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { InternalZonesPreview } from "@/components/settings-mockup/internal-zones-preview";

const title = "Zone interne — anteprima — Suitefficio";
const description = "Anteprima con dati finti delle zone interne dell’azienda, dei collaboratori per zona e della scelta tra lista e inventario insieme o divisi; nessun dato viene salvato.";

export const Route = createFileRoute("/_authenticated/impostazioni_/zone-interne-anteprima")({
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
    <AppShell title="Zone interne" description="Anteprima con dati finti: nessuna impostazione reale viene modificata.">
      <InternalZonesPreview />
    </AppShell>
  ),
});
