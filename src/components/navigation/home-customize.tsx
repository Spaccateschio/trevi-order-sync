import { ArrowDown, ArrowUp, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { DEFAULT_HIDDEN_INDICATORS, HOME_INDICATORS, HOME_SECTIONS, moveSection, toggleIndicator, toggleItem, toggleSection, type HomeBlock, type HomeLayout, type ResolvedHome } from "@/lib/home-layout";
import type { ModuleKey, NavItem } from "@/lib/navigation";

/** «Personalizza Home»: propone solo sezioni e indicatori permessi dal ruolo; il database scarta comunque il resto al salvataggio. */
export function HomeCustomize({ open, onOpenChange, resolved, blocks, activityOptions, activities, onChange, onReset }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resolved: ResolvedHome;
  blocks: readonly HomeBlock[];
  activityOptions: NavItem[];
  activities: ModuleKey[];
  onChange: (layout: HomeLayout) => void;
  onReset: () => void;
}) {
  const current: HomeLayout = { order: resolved.order, hidden: resolved.hidden, shown: resolved.shown, hiddenIndicators: resolved.hiddenIndicators.filter((key) => !DEFAULT_HIDDEN_INDICATORS.includes(key)), shownIndicators: resolved.shownIndicators, activities };
  // Prima le attività accese, nell'ordine scelto (è l'ordine delle card nella Home); poi le altre.
  const chosen = activities.flatMap((key) => activityOptions.find((item) => item.key === key) ?? []);
  const activityRows = [...chosen, ...activityOptions.filter((item) => !activities.includes(item.key))];
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto flex max-h-[85dvh] w-full max-w-xl flex-col gap-0 rounded-t-2xl p-0 data-[state=closed]:duration-150 data-[state=open]:duration-200 motion-reduce:animate-none! motion-reduce:transition-none!">
        <SheetHeader className="shrink-0 space-y-0.5 border-b px-4 py-3 pr-12 text-left">
          <SheetTitle className="font-display text-base">Personalizza Home</SheetTitle>
          <SheetDescription className="text-xs text-foreground/75">Scegli cosa vedere e in che ordine. Vale solo per te, in questa azienda, su tutti i tuoi dispositivi.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 touch-pan-y space-y-4 overflow-y-auto overscroll-contain px-4 py-3">
          <Group title="Sezioni e ordine">
            {resolved.order.map((key, index) => (
              <li key={key} className="flex min-h-11 items-center gap-1.5">
                <span className="min-w-0 flex-1 text-sm">{HOME_SECTIONS[key].label}</span>
                <Button type="button" size="icon" variant="ghost" className="h-11 w-11" disabled={index === 0} aria-label={`Sposta su ${HOME_SECTIONS[key].label}`} onClick={() => onChange({ ...current, order: moveSection(resolved.order, key, -1) })}><ArrowUp className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant="ghost" className="h-11 w-11" disabled={index === resolved.order.length - 1} aria-label={`Sposta giù ${HOME_SECTIONS[key].label}`} onClick={() => onChange({ ...current, order: moveSection(resolved.order, key, 1) })}><ArrowDown className="h-4 w-4" /></Button>
                <Switch checked={!resolved.hidden.includes(key)} aria-label={`Mostra ${HOME_SECTIONS[key].label}`} onCheckedChange={() => onChange({ ...current, ...toggleSection(resolved, key, blocks) })} />
              </li>
            ))}
          </Group>
          {resolved.indicators.length ? (
            <Group title="Indicatori operativi">
              {resolved.indicators.map((key) => (
                <li key={key} className="flex min-h-11 items-center justify-between gap-2 text-sm">
                  {HOME_INDICATORS[key].label}
                  <Switch checked={!resolved.hiddenIndicators.includes(key)} aria-label={`Mostra ${HOME_INDICATORS[key].label}`} onCheckedChange={() => onChange({ ...current, ...toggleIndicator(resolved, key) })} />
                </li>
              ))}
            </Group>
          ) : null}
          {activityOptions.length ? (
            <Group title="Attività preferite">
              {activityRows.map((item) => {
                const index = activities.indexOf(item.key);
                return (
                <li key={item.key} className="flex min-h-11 items-center gap-1.5 text-sm">
                  <span className="min-w-0 flex-1">{item.label}</span>
                  {index >= 0 ? (
                    <>
                      <Button type="button" size="icon" variant="ghost" className="h-11 w-11" disabled={index === 0} aria-label={`Sposta su ${item.label}`} onClick={() => onChange({ ...current, activities: moveSection(activities, item.key, -1) })}><ArrowUp className="h-4 w-4" /></Button>
                      <Button type="button" size="icon" variant="ghost" className="h-11 w-11" disabled={index === activities.length - 1} aria-label={`Sposta giù ${item.label}`} onClick={() => onChange({ ...current, activities: moveSection(activities, item.key, 1) })}><ArrowDown className="h-4 w-4" /></Button>
                    </>
                  ) : null}
                  <Switch checked={activities.includes(item.key)} aria-label={`Mostra ${item.label}`} onCheckedChange={() => onChange({ ...current, activities: toggleItem(activities, item.key) })} />
                </li>
                );
              })}
            </Group>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-2 border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="outline" className="h-11 flex-1" onClick={onReset}><RotateCcw className="h-4 w-4" />Ripristina</Button>
          <Button type="button" className="h-11 flex-1" onClick={() => onOpenChange(false)}>Fatto</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{title}</h3>
      <ul className="mt-1 divide-y divide-border/70">{children}</ul>
    </div>
  );
}
