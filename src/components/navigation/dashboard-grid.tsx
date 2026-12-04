import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, LayoutGrid } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { activeCompany, useIdentity } from "@/hooks/use-identity";
import { orderedKeys, useNavigationPreferences } from "@/hooks/use-navigation-preferences";
import { authorizedNavItems, type ModuleKey, type NavGroupKey, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const HOME_SHORTCUTS: ModuleKey[] = [
  "vendite.preparazione",
  "acquisti.lista-spesa",
  "vendite.consegne",
  "impostazioni.tramogge",
  // Se un profilo non ha tutte le attività principali, si propongono solo altre aree già autorizzate.
  "acquisti.ordini",
  "vendite.ordini-clienti",
  "acquisti.inventario",
  "vendite.clienti",
  "acquisti.fornitori",
  "vendite.prodotti",
  "acquisti.prodotti",
  "acquisti.catalogo",
];

const SHORTCUT_TONES = [
  {
    card: "border-stage-working/20 bg-stage-working/5",
    icon: "bg-stage-working/10 text-stage-working",
    decoration: "bg-stage-working/10",
  },
  {
    card: "border-accent/25 bg-accent/5",
    icon: "bg-accent/15 text-accent-foreground",
    decoration: "bg-accent/15",
  },
  {
    card: "border-stage-ready/20 bg-stage-ready/5",
    icon: "bg-stage-ready/10 text-stage-ready",
    decoration: "bg-stage-ready/10",
  },
  {
    card: "border-primary/15 bg-primary/5",
    icon: "bg-primary/10 text-primary",
    decoration: "bg-primary/10",
  },
] as const;

export function DashboardGrid({ dashboard }: { dashboard: "main" | NavGroupKey }) {
  const { data: identity } = useIdentity();
  const company = activeCompany(identity);
  const { preferences } = useNavigationPreferences(identity?.userId, company?.companyId);
  const authorized = authorizedNavItems(identity);
  const candidates = authorized.filter((item) => item.dashboard === dashboard);
  const byKey = new Map(candidates.map((item) => [item.key, item]));
  const items = orderedKeys(candidates.map((item) => item.key), preferences.dashboard)
    .filter((key) => !preferences.dashboard.hidden.includes(key) || byKey.get(key)?.alwaysVisible)
    .flatMap((key) => byKey.get(key) ?? []);

  if (dashboard === "main") {
    const shortcuts = HOME_SHORTCUTS.flatMap((key) => {
      const item = authorized.find((candidate) => candidate.key === key);
      return item?.to ? [item] : [];
    }).slice(0, 4);
    const firstName = identity?.profile?.firstName?.trim();

    return (
      <div className="mx-auto w-full max-w-4xl space-y-3 sm:space-y-5">
        <section className="relative overflow-hidden rounded-xl border border-border/80 bg-secondary/60 p-4 shadow-sm sm:rounded-2xl sm:p-5" aria-labelledby="home-welcome">
          <div className="absolute -right-14 -top-20 h-48 w-48 rounded-full bg-accent/15" aria-hidden="true" />
          <div className="absolute -bottom-24 right-20 h-40 w-40 rounded-full bg-stage-working/5" aria-hidden="true" />
          <div className="relative flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:text-xs">
                {company?.companyName ?? "Il tuo spazio di lavoro"}
              </p>
              <h1 id="home-welcome" className="mt-1 text-xl font-semibold capitalize tracking-tight sm:text-2xl">
                Bentornato{firstName ? `, ${firstName}` : ""}
              </h1>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                Attività e aree di lavoro, a portata di mano.
              </p>
              <Badge variant="secondary" className="mt-2.5 gap-1.5 bg-stage-ready/10 px-2 py-0.5 text-[11px] text-foreground hover:bg-stage-ready/10 sm:text-xs">
                <Check className="h-3.5 w-3.5 text-stage-ready" aria-hidden="true" />
                Spazio di lavoro pronto
              </Badge>
            </div>
            <span className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-background/70 bg-background/70 text-primary shadow-sm min-[420px]:flex sm:h-20 sm:w-20" aria-hidden="true">
              <LayoutGrid className="home-icon-animated h-8 w-8 text-accent sm:h-10 sm:w-10" strokeWidth={1.5} />
            </span>
          </div>
        </section>

        {shortcuts.length ? (
          <section aria-labelledby="home-activities">
            <HomeHeading id="home-activities" title="Le tue attività" description="Accedi rapidamente al lavoro quotidiano." />
            <div className="mt-2 grid grid-cols-2 gap-2 sm:gap-3">
              {shortcuts.map((item, index) => (
                <HomeShortcut key={item.key} item={item} tone={SHORTCUT_TONES[index % SHORTCUT_TONES.length] ?? SHORTCUT_TONES[0]} />
              ))}
            </div>
          </section>
        ) : null}

        <section aria-labelledby="home-areas">
          <HomeHeading id="home-areas" title="Vai a" description="Tutte le aree del tuo spazio di lavoro." />
          <div className="mt-2 grid grid-cols-4 gap-2 sm:gap-3">
            {items.map((item) => (
              <HomeArea key={item.key} item={item} />
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2 sm:gap-3 xl:grid-cols-3">
      {items.map((item) => {
        const content = (
          <>
            {/* Smartphone: compatta, icona | titolo | freccia in riga, descrizione sotto */}
            <div className="flex flex-col gap-1 sm:hidden">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-primary"><item.icon className="h-4 w-4" /></span>
                <h2 className="min-w-0 flex-1 truncate text-sm font-semibold leading-tight">{item.label}</h2>
                {item.to ? <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" /> : null}
              </div>
              <p className="min-w-0 truncate text-xs leading-snug text-muted-foreground">{item.description}</p>
            </div>
            {/* Desktop/tablet: invariato */}
            <div className="hidden items-start justify-between gap-3 sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-md bg-muted text-primary"><item.icon className="h-5 w-5" /></span>
              {item.to ? <ArrowRight className="h-4 w-4 text-muted-foreground" /> : null}
            </div>
            <div className="hidden sm:block">
              <h2 className="font-display text-base font-semibold">{item.label}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
            </div>
          </>
        );
        if (!item.to) return <section key={item.key} className="flex flex-col justify-between rounded-lg border border-dashed border-border bg-muted/30 px-3 py-2.5 opacity-75 sm:min-h-36 sm:p-4">{content}</section>;
        const className = cn("flex flex-col justify-between rounded-lg border border-border bg-card px-3 py-2.5 shadow-sm transition-colors", "hover:border-primary/40 hover:bg-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-36 sm:p-4");
        return item.search ? <Link key={item.key} to={item.to} search={item.search} className={className}>{content}</Link> : <Link key={item.key} to={item.to} className={className}>{content}</Link>;
      })}
    </div>
  );
}

function HomeHeading({ id, title, description }: { id: string; title: string; description: string }) {
  return (
    <div>
      <h2 id={id} className="flex items-center gap-2 text-base font-semibold tracking-tight sm:text-lg">
        <span className="h-4 w-1 rounded-full bg-accent" aria-hidden="true" />
        {title}
      </h2>
      <p className="ml-3 mt-1 hidden text-xs text-muted-foreground sm:block">{description}</p>
    </div>
  );
}

function HomeShortcut({ item, tone }: { item: NavItem; tone: (typeof SHORTCUT_TONES)[number] }) {
  if (!item.to) return null;

  return (
    <Link
      to={item.to}
      className={cn(
        "group relative flex h-28 min-w-0 flex-col overflow-hidden rounded-xl border p-2.5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-[359px]:h-24 sm:h-32 sm:rounded-2xl sm:p-4",
        tone.card,
      )}
    >
      <span className={cn("absolute -bottom-10 -right-10 h-24 w-24 rounded-full", tone.decoration)} aria-hidden="true" />
      <span className="relative flex items-start justify-between gap-2">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10 sm:rounded-xl", tone.icon)}>
          <item.icon className="home-icon-animated h-4 w-4 sm:h-5 sm:w-5" style={{ animationDelay: `${HOME_SHORTCUTS.indexOf(item.key) * 180}ms` }} aria-hidden="true" />
        </span>
        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 sm:h-4 sm:w-4" aria-hidden="true" />
      </span>
      <span className="relative mt-2 font-display text-[13px] font-semibold leading-tight sm:text-base">{item.label}</span>
      <span className="relative mt-1 line-clamp-2 text-[10px] leading-3.5 text-muted-foreground max-[359px]:hidden sm:line-clamp-1 sm:text-xs">{item.description}</span>
    </Link>
  );
}

function HomeArea({ item }: { item: NavItem }) {
  const content = (
    <>
      <span className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg bg-muted text-primary transition-colors group-hover:bg-accent/15 sm:h-8 sm:w-8">
        <item.icon className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-6" aria-hidden="true" />
      </span>
      <span className="mt-1.5 text-center font-display text-[10px] font-semibold leading-3 sm:text-xs">{item.label}</span>
    </>
  );
  const className = "group flex h-16 min-w-0 flex-col items-center justify-center rounded-lg border border-border/80 bg-card p-1.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:rounded-xl";

  if (!item.to) return <section className={cn(className, "border-dashed opacity-75")}>{content}</section>;
  return item.search
    ? <Link to={item.to} search={item.search} className={className}>{content}</Link>
    : <Link to={item.to} className={className}>{content}</Link>;
}
