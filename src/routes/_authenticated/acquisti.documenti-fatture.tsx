import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { ContabDocumentsPage, type ContabView } from "@/components/contab-documents/contab-documents-page";
import { DocumentsFreshness } from "@/components/documents/documents-freshness";
import { useIdentity } from "@/hooks/use-identity";

const VISTE = ["documenti", "fatture", "pagamenti", "saldo"] as const;

export const Route = createFileRoute("/_authenticated/acquisti/documenti-fatture")({
  validateSearch: (search: Record<string, unknown>): ContabView => {
    const v = search["vista"];
    const doc = typeof search["doc"] === "string" ? search["doc"] : undefined;
    return { vista: (VISTE as readonly string[]).includes(String(v)) ? (v as ContabView["vista"]) : "documenti", doc };
  },
  head: () => ({
    meta: [
      { title: "Documenti e fatture — Trevi Fruit" },
      { name: "description", content: "I tuoi documenti, fatture, pagamenti e il saldo con il fornitore." },
    ],
  }),
  component: Page,
});

function Page() {
  const view = Route.useSearch();
  const navigate = useNavigate({ from: "/acquisti/documenti-fatture" });
  // Solo aggiunta: i documenti di questa pagina valgono per tutte le aziende dell'utente, quindi l'ora dell'aggiornamento le comprende tutte.
  const { data: identity } = useIdentity();
  const companyIds = (identity?.memberships ?? []).map((membership) => membership.companyId);
  const title = view.doc ? "Dettaglio documento" : view.vista === "saldo" ? "Saldo e riscontri" : "Documenti e fatture";
  return (
    <AppShell title={title}>
      <DocumentsFreshness companyIds={companyIds} className="mb-2" />
      <ContabDocumentsPage view={view} go={(v) => void navigate({ search: v })} />
    </AppShell>
  );
}
