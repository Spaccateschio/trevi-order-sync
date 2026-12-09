import { Link } from "@tanstack/react-router";

import { Skeleton } from "@/components/ui/skeleton";
import type { ActivityStat } from "@/lib/home-secondary";
import type { ModuleKey, NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/** Tinte condivise da tutte le attività, con o senza conteggio. */
const TONES: Partial<Record<ModuleKey, { card: string; icon: string; motion: string }>> = {
  "vendite.preparazione": { card: "border-stage-working/40 bg-stage-working/15 hover:bg-stage-working/20", icon: "bg-stage-working text-background", motion: "home-icon-slide" },
  "acquisti.lista-spesa": { card: "border-accent/50 bg-accent/20 hover:bg-accent/30", icon: "bg-accent text-accent-foreground", motion: "home-icon-slide" },
  "vendite.consegne": { card: "border-stage-ready/40 bg-stage-ready/15 hover:bg-stage-ready/20", icon: "bg-stage-ready text-background", motion: "home-icon-slide" },
  "impostazioni.tramogge": { card: "border-primary/30 bg-primary/10 hover:bg-primary/15", icon: "bg-sidebar text-sidebar-primary", motion: "home-icon-slide" },
  "acquisti.ordini": { card: "border-stage-working/40 bg-stage-working/15 hover:bg-stage-working/20", icon: "bg-stage-working text-background", motion: "home-icon-slide" },
  "acquisti.inventario": { card: "border-stage-ready/40 bg-stage-ready/15 hover:bg-stage-ready/20", icon: "bg-stage-ready text-background", motion: "home-icon-slide" },
  "acquisti.fornitori": { card: "border-accent/50 bg-accent/20 hover:bg-accent/30", icon: "bg-accent text-accent-foreground", motion: "home-icon-slide" },
  "acquisti.prodotti": { card: "border-stage-working/40 bg-stage-working/15 hover:bg-stage-working/20", icon: "bg-stage-working text-background", motion: "home-icon-slide" },
  "vendite.prodotti": { card: "border-stage-working/40 bg-stage-working/15 hover:bg-stage-working/20", icon: "bg-stage-working text-background", motion: "home-icon-slide" },
};
const FALLBACK = { card: "border-accent/50 bg-accent/20 hover:bg-accent/30", icon: "bg-accent text-accent-foreground", motion: "home-icon-slide" };

export function homeActivityTone(key: ModuleKey) {
  return TONES[key] ?? FALLBACK;
}

/** Card colorata e compatta: icona, numero grande e titolo; il significato del numero resta nell'etichetta per chi legge da schermo. */
export function HomeActivityCard({ item, stat, loading, delay = 0 }: { item: NavItem; stat: ActivityStat | null; loading: boolean; delay?: number }) {
  if (!item.to) return null;
  const tone = homeActivityTone(item.key);
  const spoken = loading || !stat ? item.label : [item.label, stat.value && stat.caption ? `${stat.value} ${stat.caption.toLowerCase()}` : stat.value, stat.line].filter(Boolean).join(": ");
  const content = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", tone.icon)}>
          <item.icon className={cn("h-4 w-4", tone.motion)} style={{ animationDelay: `${delay}ms` }} aria-hidden="true" />
        </span>
        {loading ? <Skeleton className="h-8 w-12 bg-foreground/10" /> : stat?.value != null ? (
          <span className="min-w-0 text-right font-display text-2xl font-bold leading-7 text-foreground tabular-nums">{stat.value}</span>
        ) : null}
      </span>
      <span className="min-w-0 text-sm font-semibold leading-5 text-foreground break-words">{item.label}</span>
    </>
  );
  const className = cn("grid h-24 min-w-0 cursor-pointer grid-rows-[2rem_2.5rem] gap-1 rounded-xl border px-2.5 py-2 text-left transition-colors motion-reduce:transition-none",
    "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background", tone.card);
  return item.search
    ? <Link to={item.to} search={item.search} className={className} aria-label={spoken}>{content}</Link>
    : <Link to={item.to} className={className} aria-label={spoken}>{content}</Link>;
}
