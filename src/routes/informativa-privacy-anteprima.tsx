import { createFileRoute } from "@tanstack/react-router";

import { PrivacyNotice } from "@/components/consent/privacy-notice";

const TITLE = "Informativa privacy (bozza) — Suitefficio";
const DESCRIPTION = "Bozza dell'informativa privacy di Suitefficio: quali dati raccogliamo, perché, per quanto tempo e come vengono letti solo in forma aggregata e anonima.";

export const Route = createFileRoute("/informativa-privacy-anteprima")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => <PrivacyNotice draft />,
});

