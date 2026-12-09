import { createFileRoute } from "@tanstack/react-router";

import { PlatformOrdersMockup } from "@/components/platform/platform-orders-mockup";

const title = "Ordini di oggi (anteprima) — Amministrazione piattaforma";
const description = "Anteprima con dati finti dell'elenco di sola lettura degli ordini del giorno.";

export const Route = createFileRoute("/piattaforma/ordini-anteprima")({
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
  component: PlatformOrdersMockup,
});
