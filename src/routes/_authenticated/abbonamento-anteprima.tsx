import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { MySubscriptionMockup } from "@/components/subscription/my-subscription-mockup";

const description = "Anteprima con dati finti: stato dell'abbonamento del fornitore, prova gratuita, fatture e avviso in Home.";

export const Route = createFileRoute("/_authenticated/abbonamento-anteprima")({
  head: () => ({
    meta: [
      { title: "Il mio abbonamento (anteprima) — Trevi Fruit" },
      { name: "description", content: description },
      { property: "og:title", content: "Il mio abbonamento (anteprima) — Trevi Fruit" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <AppShell title="Il mio abbonamento" description="Anteprima con dati finti: nessun pagamento e nessun dato salvato.">
      <MySubscriptionMockup />
    </AppShell>
  ),
});
