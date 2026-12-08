import { ArrowDown, ArrowUp, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { activityModule, DEFAULT_HIDDEN_INDICATORS, HOME_SECTIONS, isActivityKey, isIndicator, moveSection, toggleIndicator, toggleSection, type HomeBlock, type HomeLayout, type HomeLayoutKey, type ResolvedHome } from "@/lib/home-layout";
import type { NavItem } from "@/lib/navigation";

/** «Personalizza Home»: sezioni e singole attività condividono lo stesso elenco, così ogni icona può stare ovunque. */
export function HomeCustomize({ open, onOpenChange, resolved, blocks, activityOptions, onChange, onReset }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resolved: ResolvedHome;
  blocks: readonly HomeBlock[];
  activityOptions: NavItem[];
  onChange: (layout: HomeLayout) => void;
  onReset: () => void;
}) {
  const labelCounts = new Map<string, number>();
  for (const item of activityOptions) labelCounts.set(item.label, (labelCounts.get(item.label) ?? 0) + 1);
  const groupLabel: Record<string, string> = { acquisti: "Acquisti", vendite: "Vendite", impostazioni: "Impostazioni", b2b: "B2B" };
  const labels = new Map(activityOptions.map((item) => {
    const area = item.group ? groupLabel[item.group] ?? item.group : null;
    return [item.key, (labelCounts.get(item.label) ?? 0) > 1 && area ? `${item.label} · ${area}` : item.label];
  }));
  const label = (key: HomeLayoutKey) => {
    if (isActivityKey(key)) {
      const module = activityModule(key)!;
      return labels.get(module) ?? module;
    }
    return HOME_SECTIONS[key].label;
  };
  const visibleActivities = (order: HomeLayoutKey[], hidden: HomeLayoutKey[]) => order.flatMap((key) => {
    const module = activityModule(key);
    return module && !hidden.includes(key) && labels.has(module) ? [module] : [];
  });
  const current: HomeLayout = {
    order: resolved.order,
    hidden: resolved.hidden,
    shown: resolved.shown,
    hiddenIndicators: resolved.hiddenIndicators.filter((key) => !DEFAULT_HIDDEN_INDICATORS.includes(key)),
    shownIndicators: resolved.shownIndicators,
    activities: visibleActivities(resolved.order, resolved.hidden),
  };
  const update = (patch: Partial<HomeLayout>) => {
    const next = { ...current, ...patch };
    // Il campo storico resta allineato per la versione pubblicata precedente; la nuova posizione è in order/hidden.
    onChange({ ...next, activities: visibleActivities(next.order, next.hidden) });
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto flex max-h-[85dvh] w-full max-w-xl flex-col gap-0 rounded-t-2xl p-0 data-[state=closed]:duration-150 data-[state=open]:duration-200 motion-reduce:animate-none! motion-reduce:transition-none!">
        <SheetHeader className="shrink-0 space-y-0.5 border-b px-4 py-3 pr-12 text-left">
          <SheetTitle className="font-display text-base">Personalizza Home</SheetTitle>
          <SheetDescription className="text-xs text-foreground/75">Scegli cosa vedere e in che ordine. Ogni attività si sposta come gli altri riquadri. Vale solo per te, in questa azienda.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 touch-pan-y space-y-4 overflow-y-auto overscroll-contain px-4 py-3">
          <Group title="Riquadri e ordine">
            {resolved.order.map((key, index) => (
              <li key={key} className="flex min-h-11 items-center gap-1.5">
                <span className="min-w-0 flex-1 text-sm">{label(key)}</span>
                <Button type="button" size="icon" variant="ghost" className="h-11 w-11" disabled={index === 0} aria-label={`Sposta su ${label(key)}`} onClick={() => update({ order: moveSection(resolved.order, key, -1) })}><ArrowUp className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant="ghost" className="h-11 w-11" disabled={index === resolved.order.length - 1} aria-label={`Sposta giù ${label(key)}`} onClick={() => update({ order: moveSection(resolved.order, key, 1) })}><ArrowDown className="h-4 w-4" /></Button>
                <Switch checked={isIndicator(key) ? !resolved.hiddenIndicators.includes(key) : !resolved.hidden.includes(key)} aria-label={`Mostra ${label(key)}`}
                  onCheckedChange={() => update(isIndicator(key) ? toggleIndicator(resolved, key) : toggleSection(resolved, key, blocks))} />
              </li>
            ))}
          </Group>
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
