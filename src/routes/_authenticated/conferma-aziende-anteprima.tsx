import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { CompanyLinkConfirmPreview } from "@/components/companies/company-link-confirm-preview";

const title = "Conferma delle aziende — anteprima — Trevi Fruit";
const description = "Proposta visiva della conferma delle aziende da parte del cliente e del periodo di transizione delle vecchie email, con dati di esempio e nessun salvataggio.";

export const Route = createFileRoute("/_authenticated/conferma-aziende-anteprima")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <AppShell title="Conferma delle aziende — anteprima">
      <CompanyLinkConfirmPreview />
    </AppShell>
  ),
});
