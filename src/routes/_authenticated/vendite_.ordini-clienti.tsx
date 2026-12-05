import { createFileRoute, Link, useCanGoBack, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { ReceivedOrdersPanel, SupplierOrderConsultation } from "@/components/sales/received-orders-panel";
import { AutoCloseIssuesPanel } from "@/components/sales/auto-close-issues-panel";
import { PendingDdtPanel } from "@/components/sales/pending-ddt-panel";
import { sharedOrderId } from "@/lib/b2b-order-sharing";
import { activeCompany, companySells, useIdentity } from "@/hooks/use-identity";

const description = "Ordini inviati dai tuoi clienti B2B, con prodotti, quantità e consegna richiesta.";

export const Route = createFileRoute("/_authenticated/vendite_/ordini-clienti")({
  validateSearch: (search: Record<string, unknown>): { ordine?: string | undefined } => ({ ordine: typeof search['ordine'] === 'string' ? sharedOrderId(search['ordine']) ?? 'invalid' : undefined }),
  head: () => ({
    meta: [
      { title: "Ordini clienti — Trevi Fruit" },
      { name: "description", content: description },
      { property: "og:title", content: "Ordini clienti — Trevi Fruit" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OrdiniClienti,
});

function OrdiniClienti() {
  const { ordine } = Route.useSearch();
  const { user } = Route.useRouteContext();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  // A shared consultation must not depend on the currently selected company's navigation capabilities.
  return ordine ? (
    <main className="mx-auto min-h-screen w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex items-start gap-2">
        {canGoBack ? (
          <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-primary" aria-label="Torna alla pagina precedente" title="Torna alla pagina precedente" onClick={() => router.history.back()}>
            <ArrowLeft aria-hidden="true" />
          </Button>
        ) : (
          <Button asChild variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-primary">
            <Link to="/dashboard" aria-label="Torna alla Home" title="Torna alla Home"><ArrowLeft aria-hidden="true" /></Link>
          </Button>
        )}
        <h1 className="min-w-0 pt-1 font-display text-2xl font-semibold">Trevi Fruit — Consultazione ordine</h1>
      </header>
      <SupplierOrderConsultation orderId={ordine} userId={user.id} />
    </main>
  ) : <OrdiniClientiOperativi />;
}

function OrdiniClientiOperativi() {
  const { data: identity, isLoading } = useIdentity();
  const company = activeCompany(identity);

  if (!isLoading && !companySells(identity)) {
    return (
      <AppShell title="Ordini clienti" description="Area riservata alle aziende che vendono.">
        <p className="text-sm text-muted-foreground">
          Il profilo di vendita non è attivo per la tua azienda.
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell title="Ordini clienti" description={description}>
      {company ? <AutoCloseIssuesPanel companyId={company.companyId} /> : null}
      {company ? <PendingDdtPanel companyId={company.companyId} /> : null}
      {company ? <ReceivedOrdersPanel companyId={company.companyId} /> : null}
      {isLoading ? <p className="text-sm text-muted-foreground">Caricamento…</p> : null}
    </AppShell>
  );
}
