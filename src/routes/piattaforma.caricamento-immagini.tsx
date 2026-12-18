import { createFileRoute } from "@tanstack/react-router";

import { BulkImageUpload } from "@/components/platform/bulk-image-upload";

const title = "Carica più immagini — Amministrazione piattaforma";
const description = "Caricamento di più immagini nella galleria condivisa, con proposte da controllare e conferma una per una.";

export const Route = createFileRoute("/piattaforma/caricamento-immagini")({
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
  component: BulkImageUpload,
});
