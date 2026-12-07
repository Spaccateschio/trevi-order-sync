import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { OrderCheckMockup } from "@/components/sales-mockup/order-check-mockup";

export const Route = createFileRoute("/_authenticated/ordine-da-controllare-anteprima")({
  head: () => ({
    meta: [
      { title: "Ordine da controllare (anteprima) — Trevi Fruit" },
      { name: "description", content: "Anteprima con dati finti: abbinare le righe del DDT all'ordine e chiudere il resto." },
      { property: "og:title", content: "Ordine da controllare (anteprima) — Trevi Fruit" },
      { property: "og:description", content: "Anteprima con dati finti: abbinare le righe del DDT all'ordine e chiudere il resto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <AppShell title="Ordine da controllare" description="Anteprima con dati finti: nessun ordine, DDT o merce viene modificato.">
      <OrderCheckMockup />
    </AppShell>
  ),
});
