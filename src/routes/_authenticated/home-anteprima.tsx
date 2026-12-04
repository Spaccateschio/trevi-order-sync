import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { HomeDaySummaryMockup } from "@/components/home-mockup/home-day-summary-mockup";
import { HomeVariantsMockup } from "@/components/home-mockup/home-variants-mockup";

const TITLE = "Proposte visive home — Trevi Fruit";
const DESCRIPTION = "Tre mockup visivi della home con dati finti, senza modificare i meccanismi operativi.";

export const Route = createFileRoute("/_authenticated/home-anteprima")({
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
  component: HomePreviewPage,
});

function HomePreviewPage() {
  return (
    <AppShell title="Proposte per la home" description="Confronta le tre alternative: solo grafica, dati finti e nessuna funzione collegata.">
      <HomeDaySummaryMockup />
      <HomeVariantsMockup />
    </AppShell>
  );
}
