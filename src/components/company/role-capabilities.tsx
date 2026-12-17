import { Check, ChevronDown, X } from "lucide-react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { roleCapabilities, type CapabilityInput } from "@/lib/role-capabilities";
import { cn } from "@/lib/utils";

/** Elenco «può / non può» di sola lettura: nessun comando, i ruoli si cambiano dove si cambiavano già. */
export function RoleCapabilityList({ input, className }: { input: CapabilityInput; className?: string }) {
  if (input.status === "attivo" && input.roles.length === 0) return <p className={cn("text-xs text-muted-foreground", className)}>Scegli almeno un ruolo per vedere cosa può fare.</p>;
  return (
    <ul className={cn("space-y-1 text-xs", className)}>
      {roleCapabilities(input).map((row) => (
        <li key={row.key} className={cn("grid grid-cols-[auto_minmax(0,1fr)] items-start gap-1.5", row.allowed ? "text-foreground" : "text-muted-foreground")}>
          {row.allowed ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" /> : <X className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          <span className="min-w-0"><span className="sr-only">{row.allowed ? "Può: " : "Non può: "}</span>{row.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Sezione chiusa all'inizio, apribile con un tocco. */
export function RoleCapabilitiesSection({ input, title = "Cosa può fare", defaultOpen = false, className }: { input: CapabilityInput; title?: string; defaultOpen?: boolean; className?: string }) {
  return (
    <Collapsible defaultOpen={defaultOpen} className={cn("rounded-lg border border-border bg-muted/30", className)}>
      <CollapsibleTrigger className="group grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        <span className="min-w-0 truncate">{title}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-3 pb-3">
        <RoleCapabilityList input={input} />
      </CollapsibleContent>
    </Collapsible>
  );
}
