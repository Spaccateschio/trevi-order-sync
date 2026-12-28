import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { PreparationDevicesSettings } from "@/components/preparation/preparation-devices-settings";
import { activeCompany, companySells, hasRole, useIdentity } from "@/hooks/use-identity";

export const Route = createFileRoute("/_authenticated/impostazioni_/tare")({
  head: () => ({
    meta: [
      { title: "Tare — Trevi Fruit" },
      { name: "description", content: "Cassette e contenitori da togliere dal peso in Preparazione." },
      { property: "og:title", content: "Tare — Trevi Fruit" },
      { property: "og:description", content: "Cassette e contenitori da togliere dal peso in Preparazione." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

function Page() {
  const { data: identity } = useIdentity();
  const companyId = activeCompany(identity)?.companyId;
  const allowed = hasRole(identity, "amministratore") && companySells(identity);
  return (
    <AppShell title="Tare">
      {allowed && companyId ? (
        <PreparationDevicesSettings companyId={companyId} kind="tare" />
      ) : (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Pagina riservata all'amministratore di un'azienda con il profilo «Vendo» attivo.
        </p>
      )}
    </AppShell>
  );
}
