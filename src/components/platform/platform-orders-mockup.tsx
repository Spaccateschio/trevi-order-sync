import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { DEMO_ORDERS } from "./platform-control-demo-data";

const hour = (iso: string) => new Date(iso).toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });

/** Anteprima «Ordini di oggi»: sola lettura, solo ora, chi compra e fornitore. */
export function PlatformOrdersMockup() {
  return (
    <div className="space-y-4">
      <Link to="/piattaforma/pannello-anteprima" className="-ml-1 inline-flex min-h-11 items-center gap-2 rounded-md px-1 text-sm font-medium focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"><ArrowLeft className="h-4 w-4" aria-hidden />Pannello</Link>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="font-display text-xl font-semibold">Ordini di oggi ({DEMO_ORDERS.length})</h1>
        <Badge variant="outline">Anteprima · dati finti</Badge>
      </div>
      <ul className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
        {DEMO_ORDERS.map((o) => (
          <li key={o.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-border bg-card p-3 text-sm">
            <span className="rounded-lg bg-accent/20 px-2 py-1 font-display text-base font-semibold tabular-nums">{hour(o.at)}</span>
            <span className="min-w-0">
              <span className="block break-words font-semibold">{o.buyer}</span>
              <span className="block break-words text-muted-foreground">Fornitore: {o.supplier}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
