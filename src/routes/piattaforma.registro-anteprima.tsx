import { createFileRoute } from "@tanstack/react-router";

import { PlatformAuditMockup } from "@/components/platform/platform-audit-mockup";

const title = "Registro (anteprima) — Amministrazione piattaforma";
const description = "Anteprima con dati finti del registro della piattaforma in italiano chiaro.";

export const Route = createFileRoute("/piattaforma/registro-anteprima")({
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
  component: PlatformAuditMockup,
});
