import { lazy, Suspense, useRef, useState, type ReactNode } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, CheckCircle2, ChevronDown, ChevronRight, CircleAlert, ClipboardList, Info, LayoutGrid, MoreVertical,
  RefreshCw, Star, Truck, Wallet, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { activeCompany, useIdentity } from "@/hooks/use-identity";
import { useIsMobile } from "@/hooks/use-mobile";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { defaultDeliveryTab, DELIVERY_TABS, groupDeliveries, HOME_PANELS, HOME_PERIOD_PANELS, parseHomeDayDetail, parseHomePeriodDetail, type DeliveryCategory, type HomeDetailRow, type HomePanelKey, type HomePeriodPanelKey } from "@/lib/home-day-detail";
import { formatHomeAmount, homeAlerts, homeAllClear, parseHomeDaySummary } from "@/lib/home-day-summary";
import { defaultActivities, EMPTY_HOME_LAYOUT, HOME_SECTIONS, resolveHome, type HomeIndicatorKey, type HomeLayout, type HomeSectionKey } from "@/lib/home-layout";
import {
  activityStat, deliveriesBarText, deliveriesInfo, deliveriesUnreportedText, HOME_PERIODS, parseHomeSecondary, topProductCriterion, topProductQuantity, type HomePeriod,
} from "@/lib/home-secondary";
import type { ModuleKey, NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

import { HomeActivityCard } from "./home-activity-card";
import { HomeCustomize } from "./home-customize";
import { WEEK_CHARTS } from "@/lib/home-week-charts";

// I grafici (e la libreria che li disegna) si caricano a parte, dopo i blocchi essenziali.
const HomeWeekChart = lazy(() => import("./home-week-charts").then((module) => ({ default: module.HomeWeekChart })));
const ChartPlaceholder = () => <Skeleton className="h-48 w-full rounded-xl" aria-label="Carico il grafico" />;

type Target = { kind: "day"; key: HomePanelKey; tab?: DeliveryCategory } | { kind: "period"; key: HomePeriodPanelKey; period: HomePeriod };

const FOCUS = "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const CARD = "rounded-xl border border-border/70 bg-card";
const TAP = "cursor-pointer transition-colors hover:border-primary/40 active:bg-muted/60 motion-reduce:transition-none";
const WIDE: readonly HomeSectionKey[] = ["attenzione", "attivita", "aree"];
/** Riquadri piccoli: se in «Personalizza Home» sono uno dopo l'altro stanno sulla stessa riga. */
const SMALL: readonly HomeSectionKey[] = ["toPrepare", "inProgress", "ready"];
const SMALL_COLS = ["", "grid-cols-1", "grid-cols-2", "grid-cols-3"];
const TODAY_FORMAT = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Rome" });
const INDICATORS: { key: Exclude<HomeIndicatorKey, "deliveries">; panel: HomePanelKey; label: string; icon: LucideIcon; color: string }[] = [
  { key: "toPrepare", panel: "toPrepare", label: "Da preparare", icon: ClipboardList, color: "text-stage-working" },
  { key: "inProgress", panel: "inProgress", label: "In lavorazione", icon: RefreshCw, color: "text-warning" },
  { key: "ready", panel: "readyToday", label: "Pronti", icon: BadgeCheck, color: "text-success" },
];

/** Home per ruolo: i blocchi visibili e i loro dati arrivano dal database; qui solo presentazione, pannelli di sola lettura e preferenze personali. */
export function HomeDashboard({ areas, authorized }: { areas: NavItem[]; authorized: NavItem[] }) {
  const { data: identity } = useIdentity();
  const company = activeCompany(identity);
  const memberId = company?.memberId;
  const capabilities = { sells: Boolean(company?.capabilities.sells), buys: Boolean(company?.capabilities.buys) };
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState<HomePeriod>("oggi");
  const [target, setTarget] = useState<Target | null>(null);
  const [customizing, setCustomizing] = useState(false);
  // Scelte appena fatte in «Personalizza Home»: valgono subito, mentre il salvataggio è in corso.
  const [draft, setDraft] = useState<HomeLayout | null>(null);
  // Alla chiusura del pannello il focus torna al pulsante da cui si è partiti.
  const opener = useRef<HTMLElement | null>(null);
  const open = (next: Target, element: HTMLElement) => {
    opener.current = element;
    setTarget(next);
  };

  // Prima lettura: l'essenziale. La seconda (blocchi secondari e preferenze) arriva dopo, senza bloccare la pagina.
  const summaryQuery = useQuery({
    queryKey: ["home-day-summary", memberId],
    enabled: Boolean(memberId) && capabilities.sells,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("home_day_summary", { _member_id: memberId ?? "" });
      if (error) throw new Error(error.message);
      return parseHomeDaySummary(data);
    },
    refetchInterval: 60_000,
  });
  const secondaryQuery = useQuery({
    queryKey: ["home-secondary", memberId, period],
    enabled: Boolean(memberId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("home_secondary", { _member_id: memberId ?? "", _period: period });
      if (error) throw new Error(error.message);
      return parseHomeSecondary(data);
    },
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const save = useMutation({
    mutationFn: async (layout: HomeLayout) => {
      const { error } = await supabase.rpc("save_home_preferences", { _member_id: memberId ?? "", _layout: layout as unknown as Json });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["home-secondary", memberId] }),
    onError: () => {
      setDraft(null);
      toast.error("Non riesco a salvare le preferenze della Home. Riprova.");
    },
  });
  const change = (layout: HomeLayout) => {
    setDraft(layout);
    save.mutate(layout);
  };

  const summary = summaryQuery.data ?? null;
  const secondary = secondaryQuery.data ?? null;
  const summaryLoading = capabilities.sells && summaryQuery.isPending;
  const secondaryLoading = secondaryQuery.isPending;
  const periodLoading = secondaryLoading || secondaryQuery.isPlaceholderData;
  const blocks = secondary?.blocks ?? summary?.blocks ?? [];
  const has = (block: (typeof blocks)[number]) => blocks.includes(block);
  const layout = draft ?? secondary?.layout ?? null;
  const resolved = resolveHome(layout, blocks, capabilities);

  const activityOptions = defaultActivities({ sells: true, buys: true }).flatMap((key) => authorized.find((item) => item.key === key && item.to) ?? []);
  const chosen = layout?.activities ?? null;
  const activities = (chosen
    ? chosen.flatMap((key) => activityOptions.find((item) => item.key === key) ?? [])
    : defaultActivities(capabilities).flatMap((key) => activityOptions.find((item) => item.key === key) ?? []).slice(0, 4));
  const activityData = { toPrepare: summary?.toPrepare ?? null, shoppingItems: secondary?.shoppingItems ?? null, pending: summary?.deliveriesPending ?? null,
    unreported: summary?.deliveriesUnreported ?? null, hoppers: secondary?.hoppers ?? null };
  // Da quale lettura dipende il numero di ogni card: finché arriva si mostra un segnaposto, mai «0».
  const activityLoading: Partial<Record<ModuleKey, boolean>> = {
    "vendite.preparazione": summaryLoading, "vendite.consegne": summaryLoading, "acquisti.lista-spesa": secondaryLoading, "impostazioni.tramogge": secondaryLoading,
  };
  // I grafici partono solo quando l'essenziale è arrivato.
  const chartsReady = Boolean(memberId) && !summaryLoading && !secondaryLoading;

  const total = summary?.deliveriesToday ?? null;
  // Tre categorie dal database: i DDT senza stato da Incassi non entrano mai in «da consegnare».
  const done = summary?.deliveriesDelivered ?? null;
  const pending = summary?.deliveriesPending ?? null;
  const unreported = deliveriesUnreportedText(summary?.deliveriesUnreported ?? null);
  const alerts = summary && has("alerts") ? homeAlerts(summary) : [];
  const top = secondary?.topProduct ?? null;
  const firstName = identity?.profile?.firstName?.trim();

  const sections: Record<HomeSectionKey, ReactNode> = {
    ...Object.fromEntries(INDICATORS.map((item) => {
      const value = item.key === "toPrepare" ? summary?.toPrepare : item.key === "inProgress" ? summary?.inProgress : summary?.readyToday;
      return [item.key, (
                  <button type="button" aria-haspopup="dialog" aria-label={`${item.label}: ${value ?? "dato non disponibile"}. Apri l'elenco`}
                    onClick={(event) => open({ kind: "day", key: item.panel }, event.currentTarget)}
                    className={cn(CARD, FOCUS, TAP, "flex min-h-16 w-full min-w-0 flex-col justify-between px-2.5 py-2 text-left")}>
                    <span className="flex items-center justify-between gap-1">
                      <Value loading={summaryLoading} value={value ?? null} className="text-2xl leading-7 sm:text-3xl sm:leading-8" />
                      <item.icon className={cn("home-icon-animated h-5 w-5 shrink-0", item.color)} aria-hidden="true" />
                    </span>
                    <span className="text-xs font-medium leading-4 text-foreground/75 sm:text-sm">{item.label}</span>
                  </button>
      )];
    })) as Record<(typeof INDICATORS)[number]["key"], ReactNode>,
    deliveries: (
            <div className={cn(CARD, "flex min-h-16 min-w-0 flex-col justify-center gap-1.5 px-3 py-2")}>
              <button type="button" aria-haspopup="dialog" onClick={(event) => open({ kind: "day", key: "deliveriesToday" }, event.currentTarget)}
                className={cn(FOCUS, "flex min-h-11 w-full cursor-pointer flex-col justify-center gap-1.5 rounded-lg text-left")}>
                <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs font-medium text-foreground/75 sm:text-sm">
                  <span className="flex items-center gap-1.5 whitespace-nowrap"><Truck className="home-icon-animated h-5 w-5 text-success" aria-hidden="true" />Consegne di oggi</span>
                  {summaryLoading ? <Skeleton className="h-4 w-24" /> : done === null || total === null ? <span>—</span> : (
                    <span className="whitespace-nowrap text-foreground tabular-nums">{deliveriesBarText(done, total)}</span>
                  )}
                </span>
                <Progress value={done !== null && total ? Math.round((done / total) * 100) : 0} className="h-1.5 bg-success/15 [&>div]:bg-success" aria-hidden="true" />
                {!summaryLoading && unreported ? <span className="text-xs text-muted-foreground">{unreported}</span> : null}
              </button>
              {pending !== null && pending > 0 ? (
                <button type="button" aria-haspopup="dialog" onClick={(event) => open({ kind: "day", key: "deliveriesToday", tab: "da_consegnare" }, event.currentTarget)}
                  className={cn(FOCUS, "-my-1 flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg text-left text-xs font-medium sm:text-sm")}>
                  <span>{deliveriesInfo(pending)}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-foreground/55" aria-hidden="true" />
                </button>
              ) : total && done === total ? <span className="text-xs text-success">Tutte consegnate</span> : null}
            </div>
    ),
    economico: (
      <Section title={HOME_SECTIONS.economico.label} aside={has("economy") ? <PeriodPicker period={period} onChange={setPeriod} /> : null}
        menu={has("economy") ? <PeriodMenu period={period} onChange={setPeriod} /> : null} expandedSummary={has("economy") ? HOME_PERIODS[period] : null}
        summary="">
        <div className={cn(CARD, "grid divide-x divide-border/70", has("economy") && has("cash") ? "grid-cols-3" : has("economy") ? "grid-cols-2" : "grid-cols-1")}>
          {has("economy") ? ([["invoiced", "Fatturato", secondary?.invoiced ?? null], ["collected", "Incassato", secondary?.collected ?? null]] as const).map(([key, label, value]) => (
            <button key={key} type="button" aria-haspopup="dialog" onClick={(event) => open({ kind: "period", key, period }, event.currentTarget)}
              className={cn(FOCUS, "min-h-16 min-w-0 cursor-pointer rounded-xl px-3 py-2 text-left active:bg-muted/60")}>
              <span className="block text-xs font-medium text-foreground/75 sm:text-sm">{label}</span>
              {periodLoading ? <Skeleton className="mt-1 h-6 w-20" /> : <span className="block truncate font-display text-lg font-bold leading-7 tabular-nums sm:text-xl">{formatHomeAmount(value)}</span>}
            </button>
          )) : null}
          {has("cash") ? (
            <button type="button" disabled aria-label="Cassa: in arrivo" className="min-h-16 min-w-0 rounded-xl px-3 py-2 text-left">
              <span className="flex items-center gap-1.5 text-xs font-medium text-foreground/75 sm:text-sm"><Wallet className="h-4 w-4 text-primary" aria-hidden="true" />Cassa</span>
              <span className="mt-1 inline-block rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-foreground/75">In arrivo</span>
            </button>
          ) : null}
        </div>
      </Section>
    ),
    venduto: (
      <Section title={HOME_SECTIONS.venduto.label} aside={<span className="text-xs text-foreground/75">{HOME_PERIODS[period]}</span>}
        menu={<PeriodMenu period={period} onChange={setPeriod} />} expandedSummary={HOME_PERIODS[period]} summary="">
        <button type="button" aria-haspopup="dialog" onClick={(event) => open({ kind: "period", key: "topProducts", period }, event.currentTarget)}
          className={cn(CARD, FOCUS, TAP, "flex min-h-16 w-full min-w-0 items-start gap-2.5 px-3 py-2 text-left")}>
          <Star className="home-icon-animated mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          {periodLoading ? <Skeleton className="h-10 flex-1" /> : top ? (
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-5 break-words sm:text-base">{top.name}</span>
              <span className="mt-0.5 block text-xs text-foreground/75 sm:text-sm">
                <strong className="font-display text-sm text-foreground tabular-nums sm:text-base">{topProductQuantity(top)}</strong>
                {top.value !== null ? <> · <span className="tabular-nums">{formatHomeAmount(top.value)}</span></> : null}
              </span>
              <span className="mt-0.5 block text-[11px] leading-4 text-foreground/70">{topProductCriterion(top, period)}</span>
            </span>
          ) : (
            <span className="min-w-0 flex-1 text-sm text-foreground/75">Nessun prodotto nei DDT arrivati in app nel periodo.</span>
          )}
          <span className="mt-0.5 flex shrink-0 items-center gap-0.5 text-xs font-medium text-foreground/70">Primi 10<ChevronRight className="h-4 w-4" aria-hidden="true" /></span>
        </button>
      </Section>
    ),
    attenzione: summaryLoading || !summary ? null : (
      <Section title={HOME_SECTIONS.attenzione.label} aside={homeAllClear(alerts) ? (
        <span className="flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />Tutto in ordine
        </span>
      ) : null}>
        {alerts.length ? (
          <ul className={cn(CARD, "divide-y divide-border/70")}>
            {alerts.map((alert) => {
              const Icon = alert.urgent ? CircleAlert : Info;
              return (
                <li key={alert.key}>
                  <button type="button" aria-haspopup="dialog" onClick={(event) => open({ kind: "day", key: alert.key }, event.currentTarget)}
                    className={cn(FOCUS, "flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border-l-4 px-2.5 py-1.5 text-left active:bg-muted/60", alert.urgent ? "border-l-destructive" : "border-l-border")}>
                    <Icon className={cn("h-4 w-4 shrink-0", alert.urgent ? "text-destructive" : "text-foreground/60")} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium leading-5">{alert.title}</span>
                      <span className="block text-xs leading-4 text-foreground/75">{alert.urgent ? "Urgente" : "Informativo"} · {alert.hint}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-foreground/55" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </Section>
    ),
    attivita: activities.length ? (
      <Section title={HOME_SECTIONS.attivita.label}>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {activities.map((item, index) => {
            if (!item.to) return null;
            const stat = activityStat(item.key, activityData);
            // Le quattro attività con un dato proprio: card colorata con numero grande. Le altre restano come sempre.
            if (stat) return <HomeActivityCard key={item.key} item={item} stat={stat} loading={activityLoading[item.key] ?? false} delay={index * 200} />;
            const content = (
              <>
                <item.icon className="home-icon-animated mt-0.5 h-5 w-5 shrink-0 text-primary" style={{ animationDelay: `${index * 160}ms` }} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-5">{item.label}</span>
                  <span className="block text-xs leading-4 text-foreground/75">{item.description}</span>
                </span>
              </>
            );
            const className = cn(CARD, FOCUS, TAP, "flex min-h-16 min-w-0 items-start gap-2 px-2.5 py-2 text-left");
            return item.search
              ? <Link key={item.key} to={item.to} search={item.search} className={className}>{content}</Link>
              : <Link key={item.key} to={item.to} className={className}>{content}</Link>;
          })}
        </div>
      </Section>
    ) : null,
    graficoVenduto: memberId ? (
      <Section title={WEEK_CHARTS.sales.title}>
        {chartsReady ? <Suspense fallback={<ChartPlaceholder />}><HomeWeekChart memberId={memberId} kind="sales" /></Suspense> : <ChartPlaceholder />}
      </Section>
    ) : null,
    graficoConsegne: memberId ? (
      <Section title={WEEK_CHARTS.deliveries.title}>
        {chartsReady ? <Suspense fallback={<ChartPlaceholder />}><HomeWeekChart memberId={memberId} kind="deliveries" /></Suspense> : <ChartPlaceholder />}
      </Section>
    ) : null,
    aree: areas.length ? (
      <Section title={HOME_SECTIONS.aree.label} summary="">
        <div className="grid grid-cols-4 gap-2">
          {areas.map((item) => {
            const content = (
              <>
                <item.icon className="h-5 w-5 text-primary" aria-hidden="true" />
                <span className="text-center text-xs font-semibold leading-4">{item.label}</span>
              </>
            );
            const className = cn(CARD, FOCUS, "flex h-16 min-w-0 flex-col items-center justify-center gap-1 px-1");
            if (!item.to) return <div key={item.key} className={cn(className, "border-dashed opacity-75")}>{content}</div>;
            return item.search
              ? <Link key={item.key} to={item.to} search={item.search} className={cn(className, TAP)}>{content}</Link>
              : <Link key={item.key} to={item.to} className={cn(className, TAP)}>{content}</Link>;
          })}
        </div>
      </Section>
    ) : null,
  };

  // Riquadri piccoli consecutivi sulla stessa riga; ogni altro blocco ha la sua.
  const rows = resolved.visible.filter((key) => sections[key]).reduce<HomeSectionKey[][]>((list, key) => {
    const last = list[list.length - 1];
    if (SMALL.includes(key) && last && SMALL.includes(last[0]!)) last.push(key);
    else list.push([key]);
    return list;
  }, []);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-3">
      <section className="rounded-xl bg-sidebar px-4 py-3 text-sidebar-foreground sm:px-5 sm:py-4" aria-labelledby="home-welcome">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/85 sm:text-xs">{company?.companyName ?? "Il tuo spazio di lavoro"}</p>
            <h1 id="home-welcome" className="mt-0.5 text-xl font-semibold tracking-tight sm:text-2xl">Bentornato{firstName ? `, ${firstName}` : ""}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-sidebar-primary sm:text-sm" suppressHydrationWarning>
              <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="inline-block first-letter:uppercase" suppressHydrationWarning>{TODAY_FORMAT.format(new Date())}</span>
            </p>
          </div>
          <button type="button" onClick={() => setCustomizing(true)} aria-haspopup="dialog" aria-label="Personalizza Home" disabled={!memberId}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground transition-transform active:scale-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar motion-reduce:transition-none sm:h-12 sm:w-12">
            <LayoutGrid className="home-icon-animated h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </section>

      {blocks.length === 0 && (summaryLoading || secondaryLoading) ? <Skeleton className="h-16 w-full rounded-xl" aria-label="Carico i dati di oggi" /> : null}

      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((row) => row.length > 1 || SMALL.includes(row[0]!)
          ? <div key={row[0]} className={cn("grid min-w-0 gap-2", SMALL_COLS[row.length])}>{row.map((key) => <div key={key} className="min-w-0">{sections[key]}</div>)}</div>
          : <div key={row[0]} className={cn("min-w-0", WIDE.includes(row[0]!) ? "lg:col-span-2" : "")}>{sections[row[0]!]}</div>)}
      </div>

      {memberId ? <HomePanel memberId={memberId} target={target} onClose={() => setTarget(null)} onClosed={() => opener.current?.focus()} /> : null}
      <HomeCustomize open={customizing} onOpenChange={setCustomizing} resolved={resolved} blocks={blocks} activityOptions={activityOptions}
        activities={activities.map((item) => item.key)} onChange={change} onReset={() => change(EMPTY_HOME_LAYOUT)} />
    </div>
  );
}

/** Numero di un indicatore: segnaposto mentre carica, «—» se il dato manca; mai «0» al posto di un dato assente. */
function Value({ loading, value, className }: { loading: boolean; value: number | null; className?: string }) {
  if (loading) return <Skeleton className="h-7 w-9" />;
  return <span className={cn("font-display font-bold tabular-nums", className)}>{value === null ? "—" : value}</span>;
}

function PeriodPicker({ period, onChange }: { period: HomePeriod; onChange: (period: HomePeriod) => void }) {
  return (
    <div className="flex gap-0.5" role="group" aria-label="Periodo">
      {(Object.keys(HOME_PERIODS) as HomePeriod[]).map((key) => (
        <button key={key} type="button" aria-pressed={period === key} onClick={() => onChange(key)}
          className={cn(FOCUS, "relative h-8 cursor-pointer rounded-full px-2 text-[11px] font-medium sm:px-2.5 sm:text-xs transition-colors after:absolute after:-inset-y-1.5 after:inset-x-0 motion-reduce:transition-none",
            period === key ? "bg-primary text-primary-foreground" : "text-foreground/75 hover:bg-muted")}>
          {HOME_PERIODS[key]}
        </button>
      ))}
    </div>
  );
}

/** Su cellulare il periodo si sceglie dai tre puntini accanto alla freccia della barra; cambia solo ciò che si legge. */
function PeriodMenu({ period, onChange }: { period: HomePeriod; onChange: (period: HomePeriod) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`Scegli il periodo: ${HOME_PERIODS[period]}`}
          className={cn(FOCUS, "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-foreground/75 hover:bg-muted")}>
          <MoreVertical className="h-5 w-5" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuRadioGroup value={period} onValueChange={(value) => { if (value in HOME_PERIODS) onChange(value as HomePeriod); }}>
          {(Object.keys(HOME_PERIODS) as HomePeriod[]).map((key) => (
            <DropdownMenuRadioItem key={key} value={key} className="min-h-11">{HOME_PERIODS[key]}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** summary: su cellulare la sezione parte chiusa su una riga (titolo e sintesi) e si apre al tocco; da tablet in su è sempre aperta. */
function Section({ title, aside, summary, menu, expandedSummary, children }: { title: string; aside?: ReactNode; summary?: ReactNode; menu?: ReactNode; expandedSummary?: ReactNode; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const collapsible = summary !== undefined;
  return (
    <section aria-label={title}>
      {collapsible ? (
        <div className={cn(CARD, "flex min-h-11 w-full items-center sm:hidden", expanded ? "mb-1.5" : "")}>
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}
            className={cn(FOCUS, "flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-[inherit] py-2 pl-3 text-left", menu ? "pr-1" : "pr-3")}>
            <span className="h-3.5 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
            <span className="shrink-0 text-sm font-semibold tracking-tight">{title}</span>
            <span className="min-w-0 flex-1 truncate text-right text-xs font-medium text-foreground/75 tabular-nums">{expanded ? expandedSummary : summary}</span>
            <ChevronDown className={cn("h-4 w-4 shrink-0 text-foreground/55 transition-transform motion-reduce:transition-none", expanded ? "rotate-180" : "")} aria-hidden="true" />
          </button>
          {menu}
        </div>
      ) : null}
      <div className={collapsible && !expanded ? "hidden sm:block" : ""}>
        <div className={cn("mb-1.5 min-h-8 items-center justify-between gap-2", collapsible ? (aside && !menu ? "flex justify-end sm:justify-between" : "hidden sm:flex") : "flex")}>
          <h2 className={cn("items-center gap-2 text-sm font-semibold tracking-tight whitespace-nowrap sm:text-base", collapsible ? "hidden sm:flex" : "flex")}>
            <span className="h-3.5 w-1 rounded-full bg-accent" aria-hidden="true" />{title}
          </h2>
          {aside}
        </div>
        {children}
      </div>
    </section>
  );
}

/** Dettaglio di un blocco, in sola lettura: dal basso su cellulare, scheda laterale su schermo largo, con freccia indietro. */
function HomePanel({ memberId, target, onClose, onClosed }: { memberId: string; target: Target | null; onClose: () => void; onClosed: () => void }) {
  const isMobile = useIsMobile();
  // L'ultimo pannello resta montato durante la chiusura, così l'animazione non mostra un pannello vuoto.
  const [last, setLast] = useState<Target>({ kind: "day", key: "toPrepare" });
  // Scheda scelta a mano nel pannello consegne; null = quella proposta (richiesta dal pulsante o la prima non vuota).
  const [tab, setTab] = useState<DeliveryCategory | null>(null);
  if (target && target !== last) { setLast(target); setTab(null); }
  const shown = target ?? last;
  const title = shown.kind === "day" ? HOME_PANELS[shown.key].title : `${HOME_PERIOD_PANELS[shown.key].title} · ${HOME_PERIODS[shown.period]}`;
  const empty = shown.kind === "day" ? HOME_PANELS[shown.key].empty : HOME_PERIOD_PANELS[shown.key].empty;
  const page = shown.kind === "day" ? HOME_PANELS[shown.key].page : null;

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["home-detail", memberId, shown.kind, shown.key, shown.kind === "period" ? shown.period : null],
    enabled: target !== null,
    queryFn: async () => {
      const { data: raw, error } = shown.kind === "day"
        ? await supabase.rpc("home_day_detail", { _member_id: memberId, _panel: shown.key })
        : await supabase.rpc("home_period_detail", { _member_id: memberId, _panel: shown.key, _period: shown.period });
      if (error) throw new Error(error.message);
      const parsed = shown.kind === "day" ? parseHomeDayDetail(shown.key, raw) : parseHomePeriodDetail(shown.key, raw);
      if (!parsed) throw new Error("Elenco non disponibile");
      return parsed;
    },
    staleTime: 30_000,
  });

  // Consegne di oggi: le righe arrivano già classificate dal database, qui si dividono solo nelle tre schede.
  const groups = shown.kind === "day" && shown.key === "deliveriesToday" && data ? groupDeliveries(data.rows) : null;
  const activeTab = groups ? (tab ?? (shown.kind === "day" ? shown.tab : undefined) ?? defaultDeliveryTab(groups)) : null;
  const rows = groups && activeTab ? groups[activeTab] : (data?.rows ?? []);
  const emptyText = activeTab && data && data.rows.length > 0 ? (DELIVERY_TABS.find((item) => item.key === activeTab)?.empty ?? empty) : empty;

  return (
    <Sheet open={target !== null} onOpenChange={(next) => { if (!next) onClose(); }}>
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        onCloseAutoFocus={(event) => { event.preventDefault(); onClosed(); }}
        className={cn("flex flex-col gap-0 p-0 data-[state=closed]:duration-150 data-[state=open]:duration-200 motion-reduce:animate-none! motion-reduce:transition-none!",
          isMobile ? "mx-auto max-h-[85dvh] w-full max-w-xl rounded-t-2xl" : "h-full w-full max-w-md sm:max-w-md")}
      >
        <SheetHeader className="shrink-0 flex-row items-center gap-1 space-y-0 border-b py-2 pl-1.5 pr-12 text-left">
          <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="Indietro" onClick={onClose}><ArrowLeft className="h-5 w-5" /></Button>
          <div className="min-w-0">
            <SheetTitle className="font-display text-base">{title}</SheetTitle>
            <SheetDescription className="text-xs text-foreground/75">
              {data ? (groups ? `${data.rows.length} DDT di oggi` : data.rows.length === 1 ? "1 voce" : `${data.rows.length} voci`) : "Elenco di sola lettura"}
            </SheetDescription>
          </div>
        </SheetHeader>

        {groups && activeTab && data && data.rows.length > 0 ? (
          <Tabs value={activeTab} onValueChange={(value) => setTab(DELIVERY_TABS.find((item) => item.key === value)?.key ?? null)} className="shrink-0 border-b px-2 py-1.5">
            <TabsList aria-label="Stato delle consegne" className="grid h-auto w-full grid-cols-3 gap-1">
              {DELIVERY_TABS.map((item) => (
                <TabsTrigger key={item.key} value={item.key} className="min-h-11 flex-col gap-0 px-1 py-1 text-xs leading-4 whitespace-normal motion-reduce:transition-none">
                  <span>{item.label}</span>
                  <span className="font-display text-sm font-bold tabular-nums">{groups[item.key].length}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        ) : null}

        <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain" aria-live="polite">
          {isPending ? (
            <p className="px-4 py-6 text-sm text-foreground/75">Carico l'elenco…</p>
          ) : isError ? (
            <div className="space-y-2 px-4 py-6 text-sm">
              <p>Non riesco a leggere l'elenco.</p>
              <Button type="button" variant="outline" className="min-h-11" onClick={() => void refetch()}>Riprova</Button>
            </div>
          ) : rows.length === 0 ? (
            <p className="px-4 py-6 text-sm text-foreground/75">{emptyText}</p>
          ) : (
            <ul className="divide-y">
              {rows.map((row, index) => (
                <li key={row.key}>
                  {row.group && row.group !== rows[index - 1]?.group ? <p className="bg-muted/60 px-4 py-1.5 text-xs font-semibold text-foreground/80">{row.group}</p> : null}
                  {row.orderId ? (
                    <Link to="/vendite/ordini-clienti" search={{ ordine: row.orderId }} className={cn("flex min-h-11 items-center gap-2 px-4 py-2", FOCUS, "focus-visible:ring-inset focus-visible:ring-offset-0")}>
                      <PanelRow row={row} />
                      <ChevronRight className="h-4 w-4 shrink-0 text-foreground/55" aria-hidden="true" />
                    </Link>
                  ) : (
                    <div className="flex min-h-11 items-center gap-2 px-4 py-2"><PanelRow row={row} /></div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {page ? (
          <div className="shrink-0 border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Button asChild className="min-h-11 w-full"><Link to={page}>Apri pagina</Link></Button>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function PanelRow({ row }: { row: HomeDetailRow }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium break-words">{row.title}</span>
        {row.subtitle ? <span className="block text-xs break-words text-foreground/75">{row.subtitle}</span> : null}
      </span>
      {row.trailing ? <span className={cn("shrink-0 text-right text-xs tabular-nums", row.muted ? "max-w-[45%] font-normal text-muted-foreground" : "font-semibold")}>{row.trailing}</span> : null}
    </>
  );
}
