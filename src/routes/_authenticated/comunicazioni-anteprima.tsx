import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { CommunicationsMockup } from "@/components/communications-mockup/communications-mockup";
import { companySells, hasRole, useIdentity } from "@/hooks/use-identity";

const description = "Anteprima con dati finti: modelli per e-mail, lettere, WhatsApp e avvisi in app verso i clienti collegati.";

export const Route = createFileRoute("/_authenticated/comunicazioni-anteprima")({
  head: () => ({
    meta: [
      { title: "Modelli comunicazioni (anteprima) — Trevi Fruit" },
      { name: "description", content: description },
      { property: "og:title", content: "Modelli comunicazioni (anteprima) — Trevi Fruit" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CommunicationsPreview,
});

function CommunicationsPreview() {
  const { data: identity, isLoading } = useIdentity();
  const allowed = companySells(identity) && hasRole(identity, "amministratore");
  return (
    <AppShell title="Modelli comunicazioni" description="Anteprima con dati finti: nessun messaggio viene inviato e nessun dato viene letto o modificato.">
      {isLoading ? null : allowed ? <CommunicationsMockup /> : <p className="text-sm text-muted-foreground">Questa pagina è riservata all’amministratore di un’azienda che vende.</p>}
    </AppShell>
  );
}
