import { createFileRoute } from "@tanstack/react-router";

import { PlatformImageLibraryMockup } from "@/components/platform/platform-image-library-mockup";

const title = "Libreria immagini — Amministrazione piattaforma";
const description = "Anteprima con dati finti della libreria condivisa delle immagini dei prodotti.";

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
  component: PlatformImageLibraryMockup,
});
