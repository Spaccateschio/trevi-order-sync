import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { PricePopupMockup } from "@/components/pricing/price-popup-mockup";

const title = "Informazioni sul prezzo — anteprima — Trevi Fruit";
const description = "Proposta visiva dell'icona informativa accanto al prezzo nella Lista della Spesa, con dati di esempio e nessun salvataggio.";

export const Route = createFileRoute("/_authenticated/acquisti/prezzo-info-anteprima")({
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
    <AppShell title="Informazioni sul prezzo — anteprima">
      <PricePopupMockup />
    </AppShell>
  ),
});
