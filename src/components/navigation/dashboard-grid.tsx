import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, LayoutGrid } from "lucide-react";

import { HomeSellerInsights, homeNumber, useHomeSummary } from "@/components/navigation/home-insights";
import { activeCompany, companySells, useIdentity } from "@/hooks/use-identity";
import { orderedKeys, useNavigationPreferences } from "@/hooks/use-navigation-preferences";
import type { HomeSummary } from "@/lib/home-summary";
import { authorizedNavItems, type ModuleKey, type NavGroupKey, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

import { HomeDashboard } from "./home-dashboard";
import { HomeDaySummary } from "./home-day-summary";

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
    card: "border-stage-working/40 bg-stage-working/15",
    icon: "bg-stage-working text-background",
    decoration: "bg-stage-working/20",
    row: "border-l-stage-working bg-stage-working/10 hover:bg-stage-working/20",
  },
  {
    card: "border-accent/50 bg-accent/20",
    icon: "bg-accent text-accent-foreground",
    decoration: "bg-accent/25",
    row: "border-l-accent bg-accent/15 hover:bg-accent/25",
  },
  {
    card: "border-stage-ready/40 bg-stage-ready/15",
    icon: "bg-stage-ready text-background",
    decoration: "bg-stage-ready/20",
    row: "border-l-stage-ready bg-stage-ready/10 hover:bg-stage-ready/20",
  },
  {
    card: "border-primary/30 bg-primary/10",
    icon: "bg-sidebar text-sidebar-primary",
    decoration: "bg-primary/15",
    row: "border-l-primary bg-primary/10 hover:bg-primary/15",
  },
] as const;

/** Movimento proprio di alcune icone; le altre usano il rimbalzo comune. Solo CSS, spento con «riduci movimento». */
const ICON_MOTION: Partial<Record<ModuleKey, string>> = {
  "vendite.consegne": "home-icon-drive",
  "acquisti.lista-spesa": "home-icon-sway",
  "impostazioni.tramogge": "home-icon-beat",
};
const iconMotion = (key: ModuleKey) => ICON_MOTION[key] ?? "home-icon-animated";

/** Numero mostrato nella card: «—» se il dato non è leggibile, «…» mentre arriva. */
function shortcutValue(key: ModuleKey, summary: HomeSummary | undefined, loading: boolean): string | null {
  if (!(key === "vendite.preparazione" || key === "acquisti.lista-spesa" || key === "vendite.consegne" || key === "impostazioni.tramogge")) return null;
  if (!summary) return loading ? "…" : "—";
  if (key === "vendite.preparazione") return homeNumber(summary.toPrepare);
  // Lista della Spesa: stesso numero del carrello in testata; con zero non si mostra alcun numero.
  if (key === "acquisti.lista-spesa") return summary.shoppingRows === 0 ? null : homeNumber(summary.shoppingRows);
  if (key === "vendite.consegne") return homeNumber(summary.deliveriesInTransit);
  return summary.hopperOnline === null ? "—" : summary.hopperOnline ? "Online" : "Offline";
}

const SHORTCUT_CAPTION: Partial<Record<ModuleKey, string>> = {
  "vendite.preparazione": "da preparare",
  "acquisti.lista-spesa": "da acquistare",
  "vendite.consegne": "in consegna",
  "impostazioni.tramogge": "linea",
};

const TODAY_FORMAT = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Rome" });

/** legacy: la Home precedente, tenuta solo per il confronto in /home-anteprima. */
export function DashboardGrid({ dashboard, legacy = false }: { dashboard: "main" | NavGroupKey; legacy?: boolean }) {
  const { data: identity } = useIdentity();
  const company = activeCompany(identity);
  const { preferences } = useNavigationPreferences(identity?.userId, company?.companyId);
  const authorized = authorizedNavItems(identity);
  const candidates = authorized.filter((item) => item.dashboard === dashboard);
  const byKey = new Map(candidates.map((item) => [item.key, item]));
  const items = orderedKeys(candidates.map((item) => item.key), preferences.dashboard)
    .filter((key) => !preferences.dashboard.hidden.includes(key) || byKey.get(key)?.alwaysVisible)
    .flatMap((key) => byKey.get(key) ?? []);

  const summaryQuery = useHomeSummary(company?.companyId, dashboard === "main" && legacy);

  if (dashboard === "main" && !legacy) return <HomeDashboard areas={items} authorized={authorized} />;

  if (dashboard === "main") {
    const summary = summaryQuery.data;
    const summaryLoading = summaryQuery.isLoading;
    const shortcuts = HOME_SHORTCUTS.flatMap((key) => {
      const item = authorized.find((candidate) => candidate.key === key);
      return item?.to ? [item] : [];
    }).slice(0, 4);
    const firstName = identity?.profile?.firstName?.trim();

    return (
      <div className="mx-auto w-full max-w-4xl space-y-3 rounded-2xl bg-linear-to-b from-accent/25 via-stage-working/10 to-stage-ready/15 p-2 sm:space-y-5 sm:p-4">
        <section className="relative overflow-hidden rounded-xl bg-sidebar p-4 text-sidebar-foreground shadow-md sm:rounded-2xl sm:p-5" aria-labelledby="home-welcome">
          <div className="absolute -right-14 -top-20 h-48 w-48 rounded-full bg-sidebar-primary/25" aria-hidden="true" />
          <div className="absolute -bottom-24 right-20 h-40 w-40 rounded-full bg-stage-working/25" aria-hidden="true" />
          <div className="relative flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/70 sm:text-xs">
                {company?.companyName ?? "Il tuo spazio di lavoro"}
              </p>
              <h1 id="home-welcome" className="mt-1 text-xl font-semibold capitalize tracking-tight sm:text-2xl">
                Bentornato{firstName ? `, ${firstName}` : ""}
              </h1>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-sidebar-primary sm:text-sm" suppressHydrationWarning>
                <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="inline-block first-letter:uppercase" suppressHydrationWarning>{TODAY_FORMAT.format(new Date())}</span>
              </p>
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-sidebar-foreground/80 sm:text-xs">
                <span className="home-status-dot h-2 w-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
                Sistema operativo
              </p>
            </div>
            <span className="home-icon-animated flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm sm:h-16 sm:w-16" aria-hidden="true">
              <LayoutGrid className="h-6 w-6 sm:h-8 sm:w-8" strokeWidth={1.75} />
            </span>
          </div>
        </section>

        {company?.capabilities.sells ? <HomeDaySummary memberId={company.memberId} /> : null}

        {shortcuts.length ? (
          <section aria-labelledby="home-activities">
            <HomeHeading id="home-activities" title="Le tue attività" description="Accedi rapidamente al lavoro quotidiano." />
            <div className="mt-2 grid grid-cols-2 gap-2 sm:gap-3">
              {shortcuts.map((item, index) => (
                <HomeShortcut key={item.key} item={item} tone={SHORTCUT_TONES[index % SHORTCUT_TONES.length] ?? SHORTCUT_TONES[0]} value={shortcutValue(item.key, summary, summaryLoading)} />
              ))}
            </div>
          </section>
        ) : null}

        {companySells(identity) ? <HomeSellerInsights summary={summary} loading={summaryLoading} /> : null}

      </div>
    );
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2 sm:gap-3 xl:grid-cols-3">
      {items.map((item, index) => {
        const tone = SHORTCUT_TONES[index % SHORTCUT_TONES.length] ?? SHORTCUT_TONES[0];
        const delay = { animationDelay: `${index * -160}ms` };
        const content = (
          <>
            {/* Smartphone: compatta, icona | titolo | freccia in riga, descrizione sotto */}
            <div className="flex flex-col gap-1 sm:hidden">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className={cn("home-icon-animated flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-sm", tone.icon)} style={delay}><item.icon className="h-4 w-4" aria-hidden="true" /></span>
                <h2 className="min-w-0 flex-1 truncate text-sm font-semibold leading-tight">{item.label}</h2>
                {item.to ? <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" /> : null}
              </div>
              <p className="min-w-0 truncate text-xs leading-snug text-muted-foreground">{item.description}</p>
            </div>
            {/* Desktop/tablet: invariato */}
            <div className="hidden items-start justify-between gap-3 sm:flex">
              <span className={cn("home-icon-animated flex h-10 w-10 items-center justify-center rounded-xl shadow-sm", tone.icon)} style={delay}><item.icon className="h-5 w-5" aria-hidden="true" /></span>
              {item.to ? <ArrowRight className="h-4 w-4 text-muted-foreground" /> : null}
            </div>
            <div className="hidden sm:block">
              <h2 className="font-display text-base font-semibold">{item.label}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
            </div>
          </>
        );
        if (!item.to) return <section key={item.key} className="flex flex-col justify-between rounded-lg border border-dashed border-border bg-muted/30 px-3 py-2.5 opacity-75 sm:min-h-36 sm:p-4">{content}</section>;
        const className = cn("flex flex-col justify-between rounded-xl border border-l-4 border-border/60 px-3 py-2.5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md", tone.row, "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-36 sm:p-4");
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

function HomeShortcut({ item, tone, value }: { item: NavItem; tone: (typeof SHORTCUT_TONES)[number]; value: string | null }) {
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
        <span className={cn(iconMotion(item.key), "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10 sm:rounded-xl", tone.icon)} style={{ animationDelay: `${HOME_SHORTCUTS.indexOf(item.key) * -180}ms` }}>
          <item.icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
        </span>
        {value !== null ? (
          <span className="flex min-w-0 flex-col items-end leading-none">
            <span className={cn("max-w-full truncate font-display font-bold tabular-nums", /^[0-9—…]+$/.test(value) ? "text-2xl sm:text-3xl" : "text-sm sm:text-base", value === "Online" && "text-success", value === "Offline" && "text-destructive")}>{value}</span>
            <span className="mt-0.5 truncate text-[9px] font-medium uppercase tracking-wide text-muted-foreground sm:text-[10px]">{SHORTCUT_CAPTION[item.key]}</span>
          </span>
        ) : (
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 sm:h-4 sm:w-4" aria-hidden="true" />
        )}
      </span>
      <span className="relative mt-2 font-display text-[13px] font-semibold leading-tight sm:text-base">{item.label}</span>
      <span className={cn("relative mt-1 text-[10px] leading-3.5 text-muted-foreground max-[359px]:hidden sm:line-clamp-1 sm:text-xs", value !== null ? "line-clamp-1" : "line-clamp-2")}>{item.description}</span>
    </Link>
  );
}

