import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { DestinationScopeBar } from "@/components/locations/destination-select";
import { useDestinationScope } from "@/components/locations/use-destination-scope";
import { InventoryCountPanel } from "@/components/inventory/inventory-count-panel";
import { SentOrdersBanner } from "@/components/purchase/sent-orders-banner";
import { ensureInventoryArchive } from "@/lib/inventory.functions";
import { activeCompany, companyBuys, hasRole, useIdentity } from "@/hooks/use-identity";

export const Route = createFileRoute("/_authenticated/acquisti/inventario")({
  validateSearch: (search: Record<string, unknown>): { sezione?: "fabbisogno" } =>
    search["sezione"] === "fabbisogno" ? { sezione: "fabbisogno" } : {},
  head: () => ({
    meta: [
      { title: "Inventario — Trevi Fruit" },
      {
        name: "description",
        content:
          "Conteggio fisico per zona di magazzino, storico completo, rettifiche tracciate e fabbisogno calcolato.",
      },
      { property: "og:title", content: "Inventario — Trevi Fruit" },
      {
        property: "og:description",
        content:
          "Conteggio fisico per zona di magazzino, storico completo, rettifiche tracciate e fabbisogno calcolato.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Inventario,
});

function Inventario() {
  const { sezione } = Route.useSearch();
  const { data: identity, isLoading } = useIdentity();
  const company = activeCompany(identity);
  const destination = useDestinationScope();
  const isAdmin = hasRole(identity, "amministratore");
  const ensureArchive = useServerFn(ensureInventoryArchive);
  const archiveQuery = useQuery({
    queryKey: ["inventory-archive", company?.companyId],
    enabled: Boolean(company?.companyId),
    queryFn: () => ensureArchive({ data: { companyId: company!.companyId } }),
  });

  if (!isLoading && !companyBuys(identity)) {
    return (
      <AppShell title="Inventario" description="Area riservata alle aziende che acquistano.">
        <p className="text-sm text-muted-foreground">
          Il profilo di acquisto non è attivo per la tua azienda.
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Inventario"
      guide="inventario"
      description="Conteggio fisico rapido per zona, con giacenza calcolata sempre visibile."
      wide
    >
      {!isLoading && company ? <SentOrdersBanner companyId={company.companyId} measuredScroll /> : null}
      {!isLoading && company ? <DestinationScopeBar page="inventario" /> : null}
      {!isLoading && company ? (
        <InventoryCountPanel
          companyId={company.companyId}
          archiveId={archiveQuery.data?.id ?? null}
          isAdmin={isAdmin}
          imageEditable={isAdmin || hasRole(identity, "operatore")}
          onlyLocationIds={destination.locationIds}
          onlyProductIds={destination.productIds}
          {...(sezione ? { initialTab: sezione } : {})}
        />
      ) : null}
      {isLoading ? <p className="text-sm text-muted-foreground">Caricamento…</p> : null}
    </AppShell>
  );
}
