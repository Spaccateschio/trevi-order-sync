import { createFileRoute } from "@tanstack/react-router";

import { EmailChangeLinkPage } from "@/components/account/email-change-link-page";

export const Route = createFileRoute("/cambio-email/conferma")({
  ssr: false,
  validateSearch: (
    search: Record<string, unknown>,
  ): { r?: string | undefined; t?: string | undefined } => ({
    r: typeof search["r"] === "string" ? search["r"] : undefined,
    t: typeof search["t"] === "string" ? search["t"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Conferma il cambio email — Trevi Fruit" },
      { name: "description", content: "Conferma la richiesta di cambio dell'email di accesso a Trevi Fruit." },
      { name: "robots", content: "noindex" },
      { name: "referrer", content: "no-referrer" },
      { property: "og:title", content: "Conferma il cambio email — Trevi Fruit" },
      { property: "og:description", content: "Conferma la richiesta di cambio dell'email di accesso a Trevi Fruit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EmailChangeConfirmPage,
});

function EmailChangeConfirmPage() {
  const { r, t } = Route.useSearch();
  return <EmailChangeLinkPage mode="conferma" requestId={r} token={t} />;
}
