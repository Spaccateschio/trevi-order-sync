import { useState } from "react";
import { Building2 } from "lucide-react";

import { CollaboratorsPanel } from "@/components/company/collaborators-panel";
import type { Membership } from "@/hooks/use-identity";
import { ALL_COMPANIES, shownAdminCompanies } from "@/lib/collaborators";
import { cn } from "@/lib/utils";

const CHIP = "inline-flex h-8 shrink-0 cursor-pointer items-center rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Collaboratori di tutte le aziende amministrate dalla persona collegata.
 * Ogni azienda usa il proprio pannello reale: permessi e inviti restano decisi dal database, azienda per azienda.
 */
export function AllCollaborators({ memberships }: { memberships: readonly Membership[] }) {
  const [filter, setFilter] = useState<string>(ALL_COMPANIES);
  const companies = shownAdminCompanies(memberships, ALL_COMPANIES);
  const shown = shownAdminCompanies(memberships, filter);
  const first = companies[0];
  if (!first) return null;
  if (companies.length === 1) return <CollaboratorsPanel memberId={first.memberId} />;

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Filtra per azienda" className="flex gap-1.5 overflow-x-auto pb-1">
        {[{ id: ALL_COMPANIES, label: "Tutte" }, ...companies.map((company) => ({ id: company.companyId, label: company.companyName }))].map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={filter === option.id}
            onClick={() => setFilter(option.id)}
            className={cn(CHIP, filter === option.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted")}
          >
            {option.label}
          </button>
        ))}
      </div>
      {shown.map((company) => (
        <section key={company.memberId} aria-label={`Collaboratori di ${company.companyName}`} className="space-y-3 rounded-xl border border-border bg-muted/30 p-3">
          <h2 className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 font-display text-base font-semibold">
            <Building2 className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="truncate">{company.companyName}</span>
          </h2>
          <CollaboratorsPanel memberId={company.memberId} />
        </section>
      ))}
    </div>
  );
}
