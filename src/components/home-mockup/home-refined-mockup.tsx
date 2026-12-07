import { useState } from "react";

import { DashboardGrid } from "@/components/navigation/dashboard-grid";
import { Button } from "@/components/ui/button";

/** Confronto tra la Home precedente e quella nuova, entrambe con i dati veri dell'azienda attiva. I comandi qui sopra non fanno parte della Home. */
export function HomeRefinedMockup() {
  const [version, setVersion] = useState<"attuale" | "migliorata">("migliorata");

  return (
    <div className="mx-auto w-full max-w-4xl space-y-3">
      <div className="space-y-2 rounded-xl border border-dashed border-border bg-muted/40 p-2.5 text-xs">
        <p className="font-semibold">Comandi dell'anteprima <span className="font-normal text-foreground/75">(non fanno parte della Home)</span></p>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Versione">
          <span className="w-16 shrink-0 text-foreground/75">Versione</span>
          {([["attuale", "Attuale"], ["migliorata", "Migliorata"]] as const).map(([key, text]) => (
            <Button key={key} type="button" size="sm" variant={version === key ? "default" : "outline"} aria-pressed={version === key} className="h-9 px-3 text-xs" onClick={() => setVersion(key)}>
              {text}
            </Button>
          ))}
        </div>
        <p className="text-foreground/75">
          {version === "attuale" ? "La Home di prima, con i dati veri." : "La Home nuova, con i dati veri e i blocchi del tuo ruolo. È già quella che si apre dalla Home."}
        </p>
      </div>

      <DashboardGrid dashboard="main" legacy={version === "attuale"} />
    </div>
  );
}
