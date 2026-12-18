import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell";
import { AllCollaborators } from "@/components/company/all-collaborators";
import { Card, CardContent } from "@/components/ui/card";
import { useIdentity } from "@/hooks/use-identity";
import { adminScopeCompanies, isAllScope, selectedAdminScopeCompany } from "@/lib/company-scope";

const title = "Persone e ruoli — Trevi Fruit";
const description = "Collaboratori e ruoli delle aziende che amministri, in un'unica pagina.";

export const Route = createFileRoute("/_authenticated/persone-e-ruoli")({
  validateSearch: (search: Record<string, unknown>): { ambito?: "tutte"; azienda?: string } => {
    const azienda = search["azienda"];
    return { ...(search["ambito"] === "tutte" ? { ambito: "tutte" as const } : {}), ...(typeof azienda === "string" && /^[0-9a-f-]{36}$/i.test(azienda) ? { azienda } : {}) };
  },
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

/** Stessi pannelli veri di Azienda → Collaboratori: ogni modifica passa dalle funzioni esistenti, azienda per azienda. */
function Page() {
  const { data: identity, isLoading } = useIdentity();
  const memberships = identity?.memberships ?? [];
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const selectedScope = isAllScope(search.ambito, memberships) ? selectedAdminScopeCompany(memberships, search.azienda) : null;
  const selectedName = selectedScope?.company.companyName;
  // L'azienda scelta sta nell'indirizzo: resta dopo una ricarica o tornando indietro.
  const select = (companyId: string | null) => void navigate({ to: ".", replace: true, search: (prev) => { const { azienda: _drop, ...rest } = prev; return companyId ? { ...rest, azienda: companyId } : rest; } });
  return (
    <AppShell title={selectedName ? `Persone e ruoli · ${selectedName}` : "Persone e ruoli"} description={selectedName ? `Collaboratori e ruoli di ${selectedName}. Ogni modifica vale solo per questa azienda.` : "Collaboratori e ruoli delle aziende che amministri. Ogni modifica vale per la singola azienda."}>
      {isLoading ? <p className="text-sm text-muted-foreground">Caricamento…</p> : adminScopeCompanies(memberships).length
        ? <AllCollaborators memberships={memberships} selected={search.azienda} onSelect={select} />
        : <Card><CardContent className="p-4 text-sm"><p className="font-medium">Pagina riservata all'amministratore</p><p className="text-muted-foreground">Persone e ruoli sono visibili solo a chi è amministratore di almeno un'azienda.</p></CardContent></Card>}
    </AppShell>
  );
}
