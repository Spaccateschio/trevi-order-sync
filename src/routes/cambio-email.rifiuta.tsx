import { createFileRoute } from "@tanstack/react-router";

import { EmailChangeLinkPage } from "@/components/account/email-change-link-page";

export const Route = createFileRoute("/cambio-email/rifiuta")({
  ssr: false,
  validateSearch: (
    search: Record<string, unknown>,
  ): { r?: string | undefined; t?: string | undefined } => ({
    r: typeof search["r"] === "string" ? search["r"] : undefined,
    t: typeof search["t"] === "string" ? search["t"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Annulla il cambio email — Trevi Fruit" },
      { name: "description", content: "Annulla una richiesta di cambio dell'email di accesso che non hai fatto tu." },
      { name: "robots", content: "noindex" },
      { name: "referrer", content: "no-referrer" },
      { property: "og:title", content: "Annulla il cambio email — Trevi Fruit" },
      { property: "og:description", content: "Annulla una richiesta di cambio dell'email di accesso che non hai fatto tu." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EmailChangeRejectPage,
});

function EmailChangeRejectPage() {
  const { r, t } = Route.useSearch();
  return <EmailChangeLinkPage mode="rifiuta" requestId={r} token={t} />;
}
