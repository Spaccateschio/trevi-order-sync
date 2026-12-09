import { createFileRoute } from "@tanstack/react-router";

import { PlatformDashboardMockup } from "@/components/platform/platform-dashboard-mockup";

const title = "Pannello (anteprima) — Amministrazione piattaforma";
const description = "Anteprima con dati finti del nuovo Pannello: numeri chiave e cose da fare adesso.";

export const Route = createFileRoute("/piattaforma/pannello-anteprima")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PlatformDashboardMockup,
});
