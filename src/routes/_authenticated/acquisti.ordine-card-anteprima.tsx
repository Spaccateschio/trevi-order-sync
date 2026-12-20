import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { CardOrderPreview } from "@/components/shopping-mockup/card-order-preview";

const title = "Ordine delle card — anteprima — Trevi Fruit";
const description = "Proposta visiva per disporre le card di Inventario e Lista della Spesa: posizione personalizzata, alfabetico, categoria, settore e fornitore, con dati di esempio e nessun salvataggio.";

export const Route = createFileRoute("/_authenticated/acquisti/ordine-card-anteprima")({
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
    <AppShell title="Ordine delle card — anteprima">
      <CardOrderPreview />
    </AppShell>
  ),
});
