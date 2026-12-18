import { MapPin } from "lucide-react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ALL_DESTINATIONS } from "@/lib/company-scope";
import { cn } from "@/lib/utils";

import { useDestinationScope } from "./use-destination-scope";

/** Secondo livello del selettore: destinazioni dell'azienda attiva. Non compare se non c'è una scelta vera. */
export function DestinationSelect({ tone = "page", className }: { tone?: "sidebar" | "page"; className?: string }) {
  const scope = useDestinationScope();
  if (!scope.available) return null;
  return (
    <Select value={scope.selected?.id ?? ALL_DESTINATIONS} onValueChange={(value) => scope.select(value === ALL_DESTINATIONS ? null : value)}>
      <SelectTrigger aria-label="Destinazione" className={cn("min-w-0", tone === "sidebar" ? "border-sidebar-border bg-sidebar-accent text-sidebar-accent-foreground" : "h-9 bg-card text-sm", className)}>
        <div className="flex min-w-0 flex-1 items-center gap-1.5 text-left"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><div className="min-w-0 truncate"><SelectValue /></div></div>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_DESTINATIONS}>Tutte le destinazioni</SelectItem>
        {scope.options.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/** Striscia sopra Lista e Inventario: scelta sul cellulare e promemoria di cosa si sta guardando. Solo vista. */
export function DestinationScopeBar({ page }: { page: "lista" | "inventario" }) {
  const scope = useDestinationScope();
  if (!scope.available) return null;
  return (
    <section aria-label="Destinazione in vista" className="mb-3 grid gap-2 rounded-md border bg-secondary/40 p-2 text-xs sm:text-sm lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <p className="min-w-0 text-muted-foreground">
        {scope.selected
          ? <><span className="font-semibold text-foreground">{scope.selected.name}</span>{" · "}{page === "lista" ? "vedi solo i prodotti che stanno di solito qui" : "vedi solo i luoghi di questa destinazione"}{scope.placeNames.length ? ` (${scope.placeNames.join(", ")})` : ""}. {page === "lista" ? "La lista resta una per l'azienda." : null}</>
          : <><span className="font-semibold text-foreground">Tutte le destinazioni</span>{" · "}{scope.companyName ?? "azienda"}</>}
      </p>
      <DestinationSelect className="w-full lg:hidden" />
    </section>
  );
}
