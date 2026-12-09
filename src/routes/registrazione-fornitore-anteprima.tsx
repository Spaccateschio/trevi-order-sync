import { createFileRoute } from "@tanstack/react-router";
import { SellerRegistrationMockup } from "@/components/subscription/seller-registration-mockup";
const description = "Registrazione fornitore in anteprima: dati fiscali, condizioni, conferma email e attivazione simulata senza pagamenti.";
export const Route = createFileRoute("/registrazione-fornitore-anteprima")({
  head: () => ({ meta: [{ title: "Registrazione fornitore (anteprima) — Suitefficio" }, { name: "description", content: description }, { property: "og:title", content: "Registrazione fornitore (anteprima) — Suitefficio" }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: SellerRegistrationMockup,
});