import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { ContabDocumentsPage, type ContabView } from "@/components/contab-documents/contab-documents-page";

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
  const title = view.doc ? "Dettaglio documento" : view.vista === "saldo" ? "Saldo e riscontri" : "Documenti e fatture";
  return (
    <AppShell title={title}>
      <ContabDocumentsPage view={view} go={(v) => void navigate({ search: v })} />
    </AppShell>
  );
}
