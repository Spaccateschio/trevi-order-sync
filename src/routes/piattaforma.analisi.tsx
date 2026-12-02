import { createFileRoute } from "@tanstack/react-router";

import { PlatformAnalyticsMockup } from "@/components/platform/platform-analytics-mockup";

export const Route = createFileRoute("/piattaforma/analisi")({
  head: () => ({
    meta: [
      { title: "Analisi — Amministrazione piattaforma" },
      {
        name: "description",
        content: "Anteprima con dati di esempio: utilizzo, vendite, prezzi, geografia e salute della piattaforma.",
      },
      { property: "og:title", content: "Analisi — Amministrazione piattaforma" },
      {
        property: "og:description",
        content: "Anteprima con dati di esempio: utilizzo, vendite, prezzi, geografia e salute della piattaforma.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PlatformAnalyticsMockup,
});
