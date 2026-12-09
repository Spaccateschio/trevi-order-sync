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

/** Card colorata: icona, numero grande (o avviso), titolo e descrizione sempre visibile sotto il titolo. */
export function HomeActivityCard({ item, stat, loading, delay = 0 }: { item: NavItem; stat: ActivityStat | null; loading: boolean; delay?: number }) {
  if (!item.to) return null;
  const tone = homeActivityTone(item.key);
  const spoken = loading || !stat ? item.label : [item.label, stat.alert, stat.description ?? (stat.value && stat.caption ? `${stat.value} ${stat.caption.toLowerCase()}` : stat.value), stat.description ? null : stat.line].filter(Boolean).join(": ");
  const description = loading ? null : stat ? stat.description ?? stat.line : item.description ?? null;
  const content = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", tone.icon)}>
          <item.icon className={cn("h-4 w-4", tone.motion)} style={{ animationDelay: `${delay}ms` }} aria-hidden="true" />
        </span>
        {loading ? <Skeleton className="h-8 w-12 bg-foreground/10" /> : stat?.alert ? (
          <span className="min-w-0 rounded-md bg-warning/25 px-1.5 py-0.5 text-right text-xs font-semibold leading-4 text-warning-foreground">{stat.alert}</span>
        ) : stat?.value != null ? (
          <span className="min-w-0 text-right font-display text-2xl font-bold leading-7 text-foreground tabular-nums">{stat.value}</span>
        ) : null}
      </span>
      <span className="min-w-0 truncate text-sm font-semibold leading-5 text-foreground">{item.label}</span>
      {loading ? <Skeleton className="h-4 w-24 bg-foreground/10" /> : <span className="min-w-0 text-xs leading-4 text-foreground/75 line-clamp-2">{description}</span>}
    </>
  );
  const className = cn("grid h-32 min-w-0 cursor-pointer grid-rows-[2.25rem_1.25rem_2rem] gap-1 rounded-xl border px-2.5 py-2 text-left transition-colors motion-reduce:transition-none",
    "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background", tone.card);
  return item.search
    ? <Link to={item.to} search={item.search} className={className} aria-label={spoken}>{content}</Link>
    : <Link to={item.to} className={className} aria-label={spoken}>{content}</Link>;
}
