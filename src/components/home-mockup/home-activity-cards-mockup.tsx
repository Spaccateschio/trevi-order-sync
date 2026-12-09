import { ClipboardList, Filter, ShoppingCart, Truck, type LucideIcon } from "lucide-react";

import { homeActivityTone } from "@/components/navigation/home-activity-card";
import { deliveriesCardText, preparationCardText, shoppingCardText, type ActivityCardText } from "@/lib/home-activity-preview";
import type { ModuleKey } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/** Solo anteprima: dati finti, nessuna lettura e nessun collegamento. */
const TODAY = "2026-12-09";
const NO_OVERDUE = { overdue: 0, oldestOverdueDay: null };

type Sample = { caseLabel: string; module: ModuleKey; title: string; icon: LucideIcon; text: ActivityCardText };
const shopping = (caseLabel: string, text: ActivityCardText): Sample => ({ caseLabel, module: "acquisti.lista-spesa", title: "Lista della Spesa", icon: ShoppingCart, text });
const preparation = (caseLabel: string, text: ActivityCardText): Sample => ({ caseLabel, module: "vendite.preparazione", title: "Preparazione", icon: ClipboardList, text });
const deliveries = (caseLabel: string, text: ActivityCardText): Sample => ({ caseLabel, module: "vendite.consegne", title: "Consegne", icon: Truck, text });

const SHOPPING: Sample[] = [
  shopping("Lista con consegna domani, 8 quantità", shoppingCardText({ deliveryDate: "2026-12-10", withQuantity: 8, total: 11 }, TODAY)),
  shopping("Lista con consegna domani, ancora vuota", shoppingCardText({ deliveryDate: "2026-12-10", withQuantity: 0, total: 11 }, TODAY)),
  shopping("Unica lista aperta con consegna ieri (il tuo caso)", shoppingCardText({ deliveryDate: "2026-12-08", withQuantity: 8, total: 11 }, TODAY)),
  shopping("Lista rimasta aperta dal 5/12", shoppingCardText({ deliveryDate: "2026-12-05", withQuantity: 8, total: 11 }, TODAY)),
  shopping("Nessuna lista aperta", shoppingCardText(null, TODAY)),
];
const OTHERS: Sample[] = [
  preparation("3 ordini di oggi da preparare", preparationCardText({ todo: 3, total: 12, ...NO_OVERDUE }, TODAY)),
  preparation("Tutto preparato", preparationCardText({ todo: 0, total: 12, ...NO_OVERDUE }, TODAY)),
  preparation("Solo ordini di ieri rimasti aperti", preparationCardText({ todo: 0, total: 0, overdue: 2, oldestOverdueDay: "2026-12-08" }, TODAY)),
  preparation("Ordini di oggi più uno arretrato", preparationCardText({ todo: 3, total: 12, overdue: 1, oldestOverdueDay: "2026-12-04" }, TODAY)),
  deliveries("5 DDT di oggi da consegnare", deliveriesCardText({ todo: 5, total: 77, ...NO_OVERDUE, unreported: 0 }, TODAY)),
  deliveries("Stato non comunicato da Incassi", deliveriesCardText({ todo: 0, total: 77, ...NO_OVERDUE, unreported: 67 }, TODAY)),
  deliveries("Solo DDT di ieri non consegnati", deliveriesCardText({ todo: 0, total: 0, overdue: 4, oldestOverdueDay: "2026-12-08", unreported: 0 }, TODAY)),
  { caseLabel: "Tramogge (stato, non conteggio)", module: "impostazioni.tramogge", title: "Tramogge", icon: Filter, text: { value: "Online", alert: null, description: "1 collegata · 2 libere, 1 occupata" } },
];

function PreviewCard({ sample }: { sample: Sample }) {
  const tone = homeActivityTone(sample.module);
  const { value, alert, description } = sample.text;
  const Icon = sample.icon;
  return (
    <li className="min-w-0 space-y-1">
      <p className="text-xs leading-4 text-muted-foreground">{sample.caseLabel}</p>
      <div data-testid="preview-card" className={cn("grid h-32 min-w-0 grid-rows-[2.25rem_1.25rem_2rem] gap-1 rounded-xl border px-2.5 py-2 text-left", tone.card)}>
        <span className="flex items-start justify-between gap-2">
          <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", tone.icon)}>
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          {alert ? (
            <span className="min-w-0 rounded-md bg-warning/25 px-1.5 py-0.5 text-right text-xs font-semibold leading-4 text-warning-foreground">{alert}</span>
          ) : value !== null ? (
            <span className="min-w-0 text-right font-display text-2xl font-bold leading-7 text-foreground tabular-nums">{value}</span>
          ) : null}
        </span>
        <span className="min-w-0 truncate text-sm font-semibold leading-5 text-foreground">{sample.title}</span>
        <span className="min-w-0 text-xs leading-4 text-foreground/75 line-clamp-2">{description}</span>
      </div>
    </li>
  );
}

function Group({ title, note, samples }: { title: string; note: string; samples: Sample[] }) {
  return (
    <section className="space-y-2">
      <h2 className="font-display text-lg font-semibold text-foreground">{title}</h2>
      <p className="text-sm text-muted-foreground">{note}</p>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{samples.map((sample) => <PreviewCard key={sample.caseLabel} sample={sample} />)}</ul>
    </section>
  );
}

export function HomeActivityCardsMockup() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
        Anteprima con dati finti (oggi = 9/12). La Home vera non è cambiata.
      </p>
      <Group title="Lista della Spesa" note="Il numero conta solo la lista con consegna oggi o futura. Una lista con consegna già passata mostra l'avviso al posto del numero." samples={SHOPPING} />
      <Group title="Stesso criterio per le altre card" note="Il numero è solo il lavoro di oggi; ciò che è rimasto aperto dai giorni scorsi è un avviso, mai sommato al numero." samples={OTHERS} />
    </div>
  );
}
