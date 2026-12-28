import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { PreparationDevicesSettings } from "@/components/preparation/preparation-devices-settings";
import { activeCompany, companySells, hasRole, useIdentity } from "@/hooks/use-identity";

export const Route = createFileRoute("/_authenticated/impostazioni_/bilance")({
  head: () => ({
    meta: [
      { title: "Bilance — Trevi Fruit" },
      { name: "description", content: "Bilance mostrate nel popup della Preparazione." },
      { property: "og:title", content: "Bilance — Trevi Fruit" },
      { property: "og:description", content: "Bilance mostrate nel popup della Preparazione." },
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
    <AppShell title="Bilance">
      {allowed && companyId ? (
        <PreparationDevicesSettings companyId={companyId} kind="bilance" />
      ) : (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Pagina riservata all'amministratore di un'azienda con il profilo «Vendo» attivo.
        </p>
      )}
    </AppShell>
  );
}
