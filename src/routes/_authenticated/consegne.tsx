import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { DeliveriesListPanel } from "@/components/deliveries/deliveries-list-panel";
import { activeCompany, hasRole, useIdentity } from "@/hooks/use-identity";

export const Route = createFileRoute("/_authenticated/consegne")({
  head: () => ({
    meta: [
      { title: "Consegne — Trevi Fruit" },
      { name: "description", content: "Area trasportatore di Trevi Fruit: consegne assegnate." },
      { property: "og:title", content: "Consegne — Trevi Fruit" },
      {
        property: "og:description",
        content: "Area trasportatore di Trevi Fruit: consegne assegnate.",
      },
    ],
  }),
  component: Consegne,
});

function Consegne() {
  const { data: identity } = useIdentity();
  const allowed = hasRole(identity, "trasportatore") || hasRole(identity, "amministratore");
  const companyId = activeCompany(identity)?.companyId ?? null;

  return (
    <AppShell title="Consegne" description="Le consegne assegnate e il loro stato.">
      {allowed && companyId ? (
        <DeliveriesListPanel key={companyId} companyId={companyId} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Questa area è riservata a chi effettua le consegne.
        </p>
      )}
    </AppShell>
  );
}
