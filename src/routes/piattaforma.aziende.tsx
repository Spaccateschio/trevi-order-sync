import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Loader2 } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  COMPANY_PROFILE_FILTERS,
  COMPANY_PROFILE_LABELS,
  companyProfileFilter,
  companyProfileSearch,
  matchesCompanyProfile,
} from "@/lib/platform-company-profile";
import { listPlatformCompanies } from "@/lib/platform.functions";

export const Route = createFileRoute("/piattaforma/aziende")({
  validateSearch: (search: Record<string, unknown>) => companyProfileSearch(search["tipo"]),
  head: () => ({
    meta: [
      { title: "Aziende — Amministrazione piattaforma" },
      {
        name: "description",
        content: "Elenco di tutte le aziende registrate sulla piattaforma, con stato e attività.",
      },
      { property: "og:title", content: "Aziende — Amministrazione piattaforma" },
      {
        property: "og:description",
        content: "Elenco di tutte le aziende registrate sulla piattaforma, con stato e attività.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlatformCompanies,
});

const STATUS_LABELS: Record<string, string> = {
  attivo: "Attiva",
  disattivato: "Disattivata",
  revocato: "Revocata",
};

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive"> = {
  attivo: "default",
  disattivato: "secondary",
  revocato: "destructive",
};

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("it-IT");
}

function PlatformCompanies() {
  const [query, setQuery] = useState("");
  const { tipo } = Route.useSearch();
  const navigate = Route.useNavigate();
  const filter = companyProfileFilter(tipo);
  const { data: companies, isLoading } = useQuery({
    queryKey: ["platform-companies"],
    queryFn: () => listPlatformCompanies(),
  });

  if (isLoading || !companies) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Caricamento" />
      </div>
    );
  }

  const filtered = companies.filter(
    (c) => matchesCompanyProfile(c, filter) && c.name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="space-y-3">
      <div className="grid gap-2 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,18rem)] lg:items-center">
        <h1 className="font-display text-xl font-semibold">Aziende</h1>
        <Tabs
          value={filter}
          onValueChange={(value) => void navigate({ to: ".", search: companyProfileSearch(value) })}
        >
          <TabsList className="grid h-auto w-full grid-cols-2 sm:inline-grid sm:w-auto sm:grid-cols-4">
            {COMPANY_PROFILE_FILTERS.map((key) => (
              <TabsTrigger key={key} value={key} className="gap-1.5">
                {COMPANY_PROFILE_LABELS[key]}
                <span className="tabular-nums text-muted-foreground">
                  {companies.filter((c) => matchesCompanyProfile(c, key)).length}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cerca azienda…"
          aria-label="Cerca azienda"
          className="h-9"
        />
      </div>
      {filtered.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border bg-card shadow-sm">
          {filtered.map((company) => (
            <li key={company.id}>
              <Link
                to="/piattaforma/aziende/$aziendaId"
                params={{ aziendaId: company.id }}
                className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-1.5 transition-colors hover:bg-muted/60 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring sm:grid-cols-[minmax(0,1fr)_auto_auto]"
              >
                <span className="min-w-0">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-medium">{company.name}</span>
                    {company.status !== "attivo" && (
                      <Badge variant={STATUS_VARIANTS[company.status] ?? "secondary"} className="shrink-0">
                        {STATUS_LABELS[company.status] ?? company.status}
                      </Badge>
                    )}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[company.city, company.profile].filter(Boolean).join(" · ")} · dal{" "}
                    {formatDate(company.registeredAt)}
                  </span>
                </span>
                <span className="hidden shrink-0 text-right text-xs tabular-nums text-muted-foreground sm:block">
                  {company.users} {company.users === 1 ? "utente" : "utenti"} · {company.ordersMonth} ordini nel mese
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {filtered.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {query ? `Nessuna azienda trovata per «${query}».` : "Nessuna azienda in questo gruppo."}
        </p>
      )}
    </div>
  );
}
