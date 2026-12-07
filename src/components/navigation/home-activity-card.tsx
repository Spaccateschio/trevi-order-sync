import { Link } from "@tanstack/react-router";

import { Skeleton } from "@/components/ui/skeleton";
import type { ActivityStat } from "@/lib/home-secondary";
import type { ModuleKey, NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/** Tinta dell'icona per attività (il movimento è uguale per tutte: qualche pixel a destra e a sinistra): blu Preparazione, ocra Lista della Spesa, verde Consegne, ardesia Tramogge. */
const TONES: Partial<Record<ModuleKey, { card: string; icon: string; motion: string }>> = {
  "vendite.preparazione": { card: "border-stage-working/40 bg-stage-working/15 hover:bg-stage-working/20", icon: "bg-stage-working text-background", motion: "home-icon-slide" },
  "acquisti.lista-spesa": { card: "border-accent/50 bg-accent/20 hover:bg-accent/30", icon: "bg-accent text-accent-foreground", motion: "home-icon-slide" },
  "vendite.consegne": { card: "border-stage-ready/40 bg-stage-ready/15 hover:bg-stage-ready/20", icon: "bg-stage-ready text-background", motion: "home-icon-slide" },
  "impostazioni.tramogge": { card: "border-primary/30 bg-primary/10 hover:bg-primary/15", icon: "bg-sidebar text-sidebar-primary", motion: "home-icon-slide" },
};
const FALLBACK = { card: "border-border/70 bg-card", icon: "bg-primary text-primary-foreground", motion: "home-icon-slide" };

/** Card colorata di «Le tue attività»: icona, numero grande con etichetta, titolo e riga di descrizione. Solo presentazione. */
export function HomeActivityCard({ item, stat, loading, delay = 0 }: { item: NavItem; stat: ActivityStat; loading: boolean; delay?: number }) {
  if (!item.to) return null;
  const tone = TONES[item.key] ?? FALLBACK;
  const spoken = loading ? item.label : [item.label, stat.value && stat.caption ? `${stat.value} ${stat.caption.toLowerCase()}` : stat.value, stat.line].filter(Boolean).join(": ");
  const content = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", tone.icon)}>
          <item.icon className={cn("h-4 w-4", tone.motion)} style={{ animationDelay: `${delay}ms` }} aria-hidden="true" />
        </span>
        {loading ? <Skeleton className="h-8 w-12 bg-foreground/10" /> : stat.value !== null ? (
          <span className="min-w-0 text-right">
            <span className="block font-display text-2xl font-bold leading-7 text-foreground tabular-nums">{stat.value}</span>
            {stat.caption ? <span className="block text-[10px] font-semibold uppercase leading-3 tracking-wide text-foreground/75">{stat.caption}</span> : null}
          </span>
        ) : null}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-5 text-foreground">{item.label}</span>
        <span className="block text-xs leading-4 text-foreground/80">{loading ? item.description : (stat.line ?? item.description)}</span>
      </span>
    </>
  );
  const className = cn("flex min-h-24 min-w-0 cursor-pointer flex-col justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left transition-colors motion-reduce:transition-none",
    "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background", tone.card);
  return item.search
    ? <Link to={item.to} search={item.search} className={className} aria-label={spoken}>{content}</Link>
    : <Link to={item.to} className={className} aria-label={spoken}>{content}</Link>;
}
