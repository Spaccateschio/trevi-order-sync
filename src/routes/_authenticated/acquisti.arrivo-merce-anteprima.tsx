import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { ReceiveAutoConfirmMockup } from "@/components/purchase/receive-auto-confirm-mockup";

const TITLE = "Arrivo merce: conferma automatica (anteprima) — Trevi Fruit";
const DESCRIPTION = "Anteprima con dati finti: righe confermate da sole dopo un'ora, correzione e righe da decidere a mano.";

export const Route = createFileRoute("/_authenticated/acquisti/arrivo-merce-anteprima")({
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
      <ReceiveAutoConfirmMockup />
    </AppShell>
  ),
});
