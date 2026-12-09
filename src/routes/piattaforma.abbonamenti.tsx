import { createFileRoute } from "@tanstack/react-router";

import { PlatformSubscriptionsMockup } from "@/components/subscription/platform-subscriptions-mockup";

const description = "Anteprima con dati di esempio: regole, piani, stato delle aziende e storico degli abbonamenti dei fornitori.";

export const Route = createFileRoute("/piattaforma/abbonamenti")({
  head: () => ({
    meta: [
      { title: "Abbonamenti e regole — Amministrazione piattaforma" },
      { name: "description", content: description },
      { property: "og:title", content: "Abbonamenti e regole — Amministrazione piattaforma" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PlatformSubscriptionsMockup,
});
