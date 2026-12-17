import { useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { Check } from "lucide-react";

import { CollaboratorsPanel } from "@/components/company/collaborators-panel";
import type { Membership } from "@/hooks/use-identity";
import { ALL_COMPANIES, shownAdminCompanies } from "@/lib/collaborators";
import { scopeCompanyColor, sortScopeCompanies } from "@/lib/company-scope";
import { cn } from "@/lib/utils";

const CHIP = "inline-flex h-10 shrink-0 gap-1.5 sm:h-9 cursor-pointer items-center rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Collaboratori di tutte le aziende amministrate dalla persona collegata.
 * Ogni azienda usa il proprio pannello reale: permessi e inviti restano decisi dal database, azienda per azienda.
 */
export function AllCollaborators({ memberships, selected, onSelect }: {
  memberships: readonly Membership[];
  /** Azienda scelta dal chiamante (es. dall'indirizzo). Senza, la scelta resta nella pagina. */
  selected?: string | undefined;
  onSelect?: (companyId: string | null) => void;
}) {
  const [local, setLocal] = useState<string>(ALL_COMPANIES);
  const companies = sortScopeCompanies(shownAdminCompanies(memberships, ALL_COMPANIES), (membership) => membership.companyName);
  // Un'azienda non amministrata (o un id sconosciuto) torna a «Tutte».
  const wanted = onSelect ? selected ?? ALL_COMPANIES : local;
  const filter = companies.some((company) => company.companyId === wanted) ? wanted : ALL_COMPANIES;
  const choose = (id: string) => (onSelect ? onSelect(id === ALL_COMPANIES ? null : id) : setLocal(id));
  const shown = filter === ALL_COMPANIES ? companies : companies.filter((company) => company.companyId === filter);
  // Solo ascolto di ciò che i pannelli hanno già letto: nessuna lettura in più.
  const counts = useQueries({ queries: companies.map((company) => ({ queryKey: ["collaborators", company.memberId] as const, queryFn: (): Promise<unknown[]> => Promise.resolve([]), enabled: false })) });
  const first = companies[0];
  if (!first) return null;
  if (companies.length === 1) return <CollaboratorsPanel memberId={first.memberId} />;

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Filtra per azienda" className="flex gap-1.5 overflow-x-auto pb-1">
        {[{ id: ALL_COMPANIES, label: "Tutte", color: null as string | null, count: null as number | null }, ...companies.map((company, index) => { const people = counts[index]?.data; return { id: company.companyId, label: company.companyName, color: scopeCompanyColor(index) as string | null, count: Array.isArray(people) ? people.length : null }; })].map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={filter === option.id}
            onClick={() => choose(option.id)}
            className={cn(CHIP, filter === option.id ? "border-primary bg-primary font-semibold text-primary-foreground shadow-sm" : "border-border bg-card hover:bg-muted")}
          >
            {filter === option.id ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : option.color ? <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: option.color }} aria-hidden="true" /> : null}
            {option.label}
            {option.count !== null ? <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", filter === option.id ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground")}><span className="sr-only">persone: </span>{option.count}</span> : null}
          </button>
        ))}
      </div>
      {shown.map((company) => (
        <section key={company.memberId} aria-label={`Collaboratori di ${company.companyName}`} className="space-y-3 rounded-xl border border-border bg-muted/30 p-3">
          <h2 className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 font-display text-base font-semibold">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: scopeCompanyColor(companies.indexOf(company)) }} aria-hidden="true" />
            <span className="truncate">{company.companyName}</span>
          </h2>
          <CollaboratorsPanel memberId={company.memberId} />
        </section>
      ))}
    </div>
  );
}
