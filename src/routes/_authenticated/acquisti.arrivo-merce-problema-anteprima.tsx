import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { ReceiveProblemMockup } from "@/components/purchase/receive-problem-mockup";

const TITLE = "Arrivo merce: conferma unica e Segnala un problema (anteprima) — Trevi Fruit";
const DESCRIPTION = "Anteprima con dati finti: un solo pulsante per confermare la merce, segnalazione dei problemi, nota sulla consegna e vista del fornitore.";

export const Route = createFileRoute("/_authenticated/acquisti/arrivo-merce-problema-anteprima")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <AppShell title="Arrivo merce" description="Anteprima con dati finti: nessun ordine, DDT o giacenza viene modificato.">
      <ReceiveProblemMockup />
    </AppShell>
  ),
});
