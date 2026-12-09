import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { HomeActivityCardsMockup } from "@/components/home-mockup/home-activity-cards-mockup";

const TITLE = "Anteprima card attività — Trevi Fruit";
const DESCRIPTION = "Proposta con dati finti per numeri e descrizioni delle card attività della Home.";

export const Route = createFileRoute("/_authenticated/home-attivita-anteprima")({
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
  component: HomeActivityPreviewPage,
});

function HomeActivityPreviewPage() {
  return (
    <AppShell title="Anteprima card attività" description="Numeri e descrizioni proposti, con dati finti.">
      <HomeActivityCardsMockup />
    </AppShell>
  );
}
