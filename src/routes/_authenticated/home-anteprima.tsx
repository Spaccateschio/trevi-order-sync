import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { HomeRefinedMockup } from "@/components/home-mockup/home-refined-mockup";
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
    <AppShell title="Anteprima Home" description="Confronto tra la Home attuale e quella migliorata: la nuova versione usa solo dati finti.">
      <HomeRefinedMockup />
      <details className="mx-auto mt-6 w-full max-w-4xl">
        <summary className="cursor-pointer text-sm font-medium text-muted-foreground">Proposte precedenti</summary>
        <div className="mt-3 space-y-4">
          <HomeDaySummaryMockup />
          <HomeVariantsMockup />
        </div>
      </details>
    </AppShell>
  );
}
