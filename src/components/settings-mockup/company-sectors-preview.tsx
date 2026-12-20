import { useState } from "react";
import { Building2, FlaskConical, Info, Layers3, ListFilter, ShoppingCart, Store } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

import {
  PLATFORM_SECTORS,
  selectedPlatformSectors,
  showSectorFilters,
  type DemoSector,
} from "./company-sectors-mockup";

type ChoiceKind = "acquisto" | "vendo";

function toggleChoice(current: string[], id: string, checked: boolean): string[] {
  return checked ? [...current, id] : current.filter((item) => item !== id);
}

function SectorChoices({
  kind,
  selected,
  onChange,
}: {
  kind: ChoiceKind;
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <ul className="mt-3 divide-y divide-border">
      {PLATFORM_SECTORS.map((sector) => {
        const id = `${kind}-${sector.id}`;
        const checked = selected.includes(sector.id);
        return (
          <li key={sector.id} className="flex min-h-14 items-center gap-3 py-2">
            <Checkbox
              id={id}
              checked={checked}
              onCheckedChange={(value) => onChange(toggleChoice(selected, sector.id, value === true))}
              className="size-5"
            />
            <Label htmlFor={id} className="grid min-w-0 flex-1 cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{sector.name}</span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {sector.categories.length} {sector.categories.length === 1 ? "categoria" : "categorie"} collegate
                </span>
              </span>
              {checked ? <Badge variant="secondary" className="shrink-0">Scelto</Badge> : null}
            </Label>
          </li>
        );
      })}
    </ul>
  );
}

function SectorBadges({ sectors, emptyText }: { sectors: DemoSector[]; emptyText: string }) {
  if (sectors.length === 0) return <p className="mt-2 text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {sectors.map((sector) => <Badge key={sector.id} variant="outline">{sector.name}</Badge>)}
    </div>
  );
}

export function CompanySectorsPreview() {
  const [buyIds, setBuyIds] = useState<string[]>(["alimentari", "pescheria", "macelleria"]);
  const [sellIds, setSellIds] = useState<string[]>(["alimentari"]);

  const buySectors = selectedPlatformSectors(buyIds);
  const sellSectors = selectedPlatformSectors(sellIds);
  const linkedSectors = PLATFORM_SECTORS.filter((sector) => buyIds.includes(sector.id) || sellIds.includes(sector.id));
  const sectorFilters = showSectorFilters(buyIds);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Anteprima con dati finti: prova pure le spunte, non viene salvato o modificato nulla.
      </p>

      <p className="flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        L’elenco dei settori è unico per tutta la piattaforma. Qui l’azienda sceglie soltanto quelli che utilizza.
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="settori-acquisto" className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <ShoppingCart className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="settori-acquisto" className="text-base font-semibold">Settori in cui acquisto</h2>
              <p className="mt-1 text-sm text-muted-foreground">Cosa trovo nel Catalogo / Listino.</p>
            </div>
          </div>
          <SectorChoices kind="acquisto" selected={buyIds} onChange={setBuyIds} />
        </section>

        <section aria-labelledby="settori-vendita" className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground">
              <Store className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="settori-vendita" className="text-base font-semibold">Settori in cui vendo</h2>
              <p className="mt-1 text-sm text-muted-foreground">Cosa posso proporre ai clienti.</p>
            </div>
          </div>
          <SectorChoices kind="vendo" selected={sellIds} onChange={setSellIds} />
        </section>
      </div>

      <section aria-labelledby="effetti-pagine" className="rounded-lg border border-border bg-card p-4">
        <h2 id="effetti-pagine" className="flex items-center gap-2 text-base font-semibold">
          <Building2 className="size-4 shrink-0" aria-hidden="true" />
          Cosa cambia nelle pagine
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-background p-3">
            <h3 className="text-sm font-semibold">Catalogo / Listino</h3>
            <p className="mt-1 text-xs text-muted-foreground">Vedrei fornitori e prodotti dei settori d’acquisto scelti.</p>
            <SectorBadges sectors={buySectors} emptyText="Nessun settore d’acquisto scelto." />
          </div>
          <div className="rounded-lg border border-border bg-background p-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <ListFilter className="size-4 shrink-0" aria-hidden="true" />
              Inventario e Lista della Spesa
            </h3>
            <p role="status" className="mt-2 text-sm text-muted-foreground">
              {sectorFilters
                ? "Filtro e ordinamento per Settore visibili."
                : buyIds.length === 1
                  ? "Filtro e ordinamento per Settore nascosti: hai scelto un solo settore."
                  : "Filtro e ordinamento per Settore compaiono scegliendo almeno due settori."}
            </p>
          </div>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Il settore del prodotto arriva dalla sua categoria: non va scelto di nuovo sulla scheda del prodotto.
        </p>
      </section>

      <section aria-labelledby="collegamenti-settori" className="rounded-lg border border-border bg-card p-4">
        <h2 id="collegamenti-settori" className="flex items-center gap-2 text-base font-semibold">
          <Layers3 className="size-4 shrink-0" aria-hidden="true" />
          Settori, categorie e sottocategorie
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Apri un settore per vedere come sono collegati.</p>
        {linkedSectors.length === 0 ? (
          <p className="mt-3 rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">Scegli almeno un settore per vedere i collegamenti.</p>
        ) : (
          <div className="mt-3 divide-y divide-border">
            {linkedSectors.map((sector) => (
              <details key={sector.id} className="group">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{sector.name}</span>
                  {buyIds.includes(sector.id) ? <Badge variant="outline">Acquisto</Badge> : null}
                  {sellIds.includes(sector.id) ? <Badge variant="outline">Vendita</Badge> : null}
                </summary>
                <div className="mb-3 space-y-3 rounded-lg bg-muted/40 p-3">
                  {sector.categories.map((category) => (
                    <div key={category.id}>
                      <p className="text-sm font-medium">{category.name}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {category.subcategories.map((subcategory) => (
                          <Badge key={subcategory} variant="secondary" className="font-normal">{subcategory}</Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="riepilogo-vendita" className="rounded-lg border border-border bg-card p-4">
        <h2 id="riepilogo-vendita" className="text-sm font-semibold">Settori proposti ai clienti</h2>
        <SectorBadges sectors={sellSectors} emptyText="Nessun settore di vendita scelto." />
      </section>
    </div>
  );
}
