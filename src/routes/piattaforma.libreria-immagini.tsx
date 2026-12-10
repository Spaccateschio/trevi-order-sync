import { createFileRoute } from "@tanstack/react-router";

import { PlatformImageLibrary } from "@/components/platform/platform-image-library";

const title = "Libreria immagini — Amministrazione piattaforma";
const description = "Galleria condivisa delle immagini dei prodotti, gestita dal super amministratore.";

export const Route = createFileRoute("/piattaforma/libreria-immagini")({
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
  component: PlatformImageLibrary,
});
