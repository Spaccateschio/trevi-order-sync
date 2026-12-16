import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { LocationsTabsMockup } from "@/components/locations/locations-tabs-mockup";

const title = "Locali — Inventario e Lista della Spesa — anteprima — Trevi Fruit";
const description = "Proposta visiva di Inventario e Lista della Spesa divisi per locale con schede, dati di esempio e nessun salvataggio.";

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
    <AppShell title="Locali — anteprima">
      <LocationsTabsMockup />
    </AppShell>
  ),
});
