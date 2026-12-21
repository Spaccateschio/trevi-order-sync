import { createFileRoute, useRouter, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { Info, ListChecks } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { AppShell } from "@/components/app-shell";
import { CustomerRequestsActions, CustomerRequestsPanel, type CustomerRequestsView } from "@/components/purchase/customer-requests-panel";
import { PurchaseOrdersPanel } from "@/components/purchase/purchase-orders-panel";
import { activeCompany, companyBuys, useIdentity } from "@/hooks/use-identity";

const description =
  "Ordini ai fornitori, consegne dichiarate, confronto con l'ordinato e carico merce in magazzino.";

export const Route = createFileRoute("/_authenticated/acquisti/ordini")({
  head: () => ({
    meta: [
      { title: "Ordini fornitore — Trevi Fruit" },
      { name: "description", content: description },
      { property: "og:title", content: "Ordini fornitore — Trevi Fruit" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OrdiniFornitore,
});

function OrdiniFornitore() {
  const { data: identity, isLoading } = useIdentity();
  const company = activeCompany(identity);
  const [detailOpen, setDetailOpen] = useState(false);
  const [view, setView] = useState<CustomerRequestsView>({ day: null, search: "" });
  const router = useRouter();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // «Gestione ordini» is the list as it was; any link that opens a precise order or purchase lands there.
  const managing = useRouterState({ select: (state) => { const p = new URLSearchParams(state.location.searchStr); return p.get("vista") === "gestione" || p.has("ordine") || p.has("acquisto"); } });
  if (!isLoading && !companyBuys(identity)) {
    return (
      <AppShell title="Ordini fornitore" description="Area riservata alle aziende che acquistano.">
        <p className="text-sm text-muted-foreground">
          Il profilo di acquisto non è attivo per la tua azienda.
        </p>
      </AppShell>
    );
  }

  if (!managing) {
    return (
      <AppShell title="Le mie richieste" compact actions={<CustomerRequestsActions view={view} onChange={setView} onManage={() => router.history.push(`${pathname}?vista=gestione`)} />}>
        {company ? <CustomerRequestsPanel companyId={company.companyId} view={view} /> : null}
        {isLoading ? <p className="text-xs text-muted-foreground">Caricamento…</p> : null}
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Ordini fornitore"
      actions={
        <><Button variant="ghost" size="icon" aria-label="Le mie richieste" title="Le mie richieste" onClick={() => router.history.push(pathname)}><ListChecks className="size-5" /></Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Informazioni sugli ordini"><Info className="size-5" /></Button>
          </PopoverTrigger>
          <PopoverContent className="text-sm">L'ordine non è giacenza: il magazzino si muove solo quando confermi il carico merce.</PopoverContent>
        </Popover></>
      }
    >
      <div className="space-y-4">
        {company ? <PurchaseOrdersPanel companyId={company.companyId} onDetailChange={setDetailOpen} /> : null}
      </div>
      {isLoading ? <p className="text-sm text-muted-foreground">Caricamento…</p> : null}
    </AppShell>
  );
}
