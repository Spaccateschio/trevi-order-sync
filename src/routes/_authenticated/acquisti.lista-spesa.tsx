import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { SentOrdersBanner } from "@/components/purchase/sent-orders-banner";
import { DestinationScopeBar } from "@/components/locations/destination-select";
import { useDestinationScope } from "@/components/locations/use-destination-scope";
import { ShoppingListPanel } from "@/components/shopping/shopping-list-panel";
import { activeCompany, companyBuys, useIdentity } from "@/hooks/use-identity";

export const Route = createFileRoute("/_authenticated/acquisti/lista-spesa")({
  validateSearch: (search: Record<string, unknown>): { lista?: string; filtro?: "con_quantita" } => ({
    ...(typeof search["lista"] === "string" && search["lista"] ? { lista: search["lista"] } : {}),
    ...(search["filtro"] === "con_quantita" ? { filtro: "con_quantita" as const } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Lista della Spesa — Trevi Fruit" },
      {
        name: "description",
        content:
          "Quantità da acquistare, suggerimento del sistema e decisione dell'operatore, con ripartizione tra più fornitori.",
      },
      { property: "og:title", content: "Lista della Spesa — Trevi Fruit" },
      {
        property: "og:description",
        content:
          "Quantità da acquistare, suggerimento del sistema e decisione dell'operatore, con ripartizione tra più fornitori.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ListaSpesa,
});

function ListaSpesa() {
  const { lista, filtro } = Route.useSearch();
  const { data: identity, isLoading } = useIdentity();
  const company = activeCompany(identity);
  const destination = useDestinationScope();

  if (!isLoading && !companyBuys(identity)) {
    return (
      <AppShell title="Lista della Spesa" description="Area riservata alle aziende che acquistano.">
        <p className="text-sm text-muted-foreground">
          Il profilo di acquisto non è attivo per la tua azienda.
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Lista della Spesa"
      guide="lista-spesa"
    >
      {company ? <SentOrdersBanner companyId={company.companyId} measuredScroll untilPickup /> : null}
      {company ? <DestinationScopeBar page="lista" /> : null}
      {company ? <ShoppingListPanel companyId={company.companyId} initialListId={lista ?? null} onlyWithQuantity={filtro === "con_quantita"} onlyProductIds={destination.productIds} /> : null}
      {isLoading ? <p className="text-sm text-muted-foreground">Caricamento…</p> : null}
    </AppShell>
  );
}
