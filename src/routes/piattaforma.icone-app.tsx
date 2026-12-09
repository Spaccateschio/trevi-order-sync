import { createFileRoute } from "@tanstack/react-router";

import { PlatformAppIconsMockup } from "@/components/platform/platform-app-icons-mockup";

const title = "Icone dell'app — Amministrazione piattaforma";
const description = "Anteprima: scelta dell'immagine e del nome delle icone che compaiono sulla schermata del dispositivo.";

export const Route = createFileRoute("/piattaforma/icone-app")({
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
  component: PlatformAppIconsMockup,
});
