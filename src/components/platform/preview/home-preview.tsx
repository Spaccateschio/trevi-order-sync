import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Bell, Building2, CheckCircle2, ClipboardList, LifeBuoy, Lock, MousePointerClick, RefreshCw, ShoppingCart, UserPlus } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { headerAttentionClass } from "@/components/navigation/header-attention";
import {
  getPlatformActivity, getPlatformHomeToday, getPlatformHomeTodo, getPlatformMarketPrices, getPlatformMarketProducts,
  getPlatformMarketSellers, getPlatformMarketUsage, getPlatformMarketZones,
} from "@/lib/platform-analytics.functions";
import { getPlatformUsagePageLabel, type PlatformUsagePageKey } from "@/lib/platform-usage";
import { cn } from "@/lib/utils";
import { UpcomingDeadlines } from "./calendar-preview";
import { Delta, HiddenNote, Insufficient, number, euro, RankBars, ReadState, TrendChart, Unavailable } from "./charts";
import { guardedComparison, liveTrend, waitingLabel, whenLabel } from "./market-live";
import { useAnalysisLog, useIncludeTest } from "./market-live-hooks";
import type { Period } from "./market-rules";
import type { PreviewSection } from "./preview-sections";

const FOCUS = "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const MARKET_PERIOD: Period = 30;

type Task = { key: string; label: string; count: number; detail: string; action: string; icon: typeof Bell; section?: PreviewSection };
/** Aree senza una fonte reale: si dichiarano, non si riempiono con numeri inventati. */
const NO_SOURCE = [
  { key: "assistenza", label: "Assistenza", icon: LifeBuoy },
  { key: "avvisi", label: "Avvisi", icon: Bell },
] as const;

function Question({ step, title, children, aside }: { step: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby={`home-${step}`} className="animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <h2 id={`home-${step}`} className="font-display text-2xl font-bold leading-7 text-foreground">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function TaskRow({ task }: { task: Task }) {
  const body = (
    <>
      <span className="flex h-14 min-w-14 items-center justify-center rounded-xl bg-sidebar px-2 font-display text-3xl font-bold tabular-nums text-sidebar-primary">{task.count}</span>
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-lg font-semibold leading-6 text-foreground"><task.icon className={cn("h-5 w-5 shrink-0", headerAttentionClass(task.count))} aria-hidden /><span className="min-w-0">{task.label}</span></span>
        <span className="block text-sm text-muted-foreground">{task.detail}</span>
      </span>
      <span className="col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-base font-semibold text-primary-foreground sm:col-span-1">{task.action}<ArrowRight className="h-4 w-4" aria-hidden /></span>
    </>
  );
  const className = cn("grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-accent/50 bg-accent/15 p-3 transition-colors hover:bg-accent/25 sm:grid-cols-[auto_minmax(0,1fr)_auto]", FOCUS);
  return (
    <li>
      {task.section
        ? <Link to="/piattaforma-anteprima/$sezione" params={{ sezione: task.section }} className={className}>{body}</Link>
        : <Link to="/piattaforma/richieste-vendo" className={className}>{body}</Link>}
    </li>
  );
}

function Tile({ section, icon: Icon, label, value, sub, alert = false, wide = false }: { section: PreviewSection; icon: typeof Bell; label: string; value: string; sub: string; alert?: boolean; wide?: boolean }) {
  return (
    <li className={cn("min-w-0", wide && "col-span-2 lg:col-span-1")}>
      <Link to="/piattaforma-anteprima/$sezione" params={{ sezione: section }} className={cn("block h-full rounded-xl border p-3 transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0", alert ? "border-destructive/40 bg-destructive/10" : "border-border bg-card", FOCUS)}>
        <span className="flex items-center gap-2 text-sm font-semibold text-muted-foreground"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sidebar text-sidebar-primary"><Icon className="h-4 w-4" aria-hidden /></span><span className="min-w-0 break-words leading-4">{label}</span></span>
        <span className="mt-2 block font-display text-3xl font-bold leading-9 tabular-nums text-foreground">{value}</span>
        <span className={cn("flex items-center gap-1 text-sm", alert ? "font-semibold text-destructive" : "text-muted-foreground")}>{alert && <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />}{sub}</span>
      </Link>
    </li>
  );
}

function MarketCard({ section, title, sub, children }: { section: PreviewSection; title: string; sub: string; children: ReactNode }) {
  return (
    <li className="home-chart-card min-w-0 rounded-xl border border-border bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0"><h3 className="font-display text-xl font-bold text-foreground">{title}</h3><p className="text-sm text-muted-foreground">{sub}</p></div>
        <Link to="/piattaforma-anteprima/$sezione" params={{ sezione: section }} aria-label={`Apri il dettaglio: ${title}`} className={cn("flex min-h-11 shrink-0 items-center gap-1 rounded-md px-2 text-sm font-semibold text-foreground underline-offset-4 hover:underline", FOCUS)}>Dettaglio<ArrowRight className="h-4 w-4" aria-hidden /></Link>
      </div>
      <div className="mt-3">{children}</div>
    </li>
  );
}

export function HomePreview({ isSuper }: { isSuper: boolean }) {
  const [chartPeriod, setChartPeriod] = useState<"7" | "30">("7");
  const [includeTest, setIncludeTest] = useIncludeTest();
  const days: Period = chartPeriod === "7" ? 7 : 30;
  useAnalysisLog(isSuper ? "pannello" : null);
  const todo = useQuery({ queryKey: ["platform-home-todo"], queryFn: () => getPlatformHomeTodo(), enabled: isSuper });
  const today = useQuery({ queryKey: ["platform-home-today", includeTest], queryFn: () => getPlatformHomeToday({ data: { includeTest } }), enabled: isSuper });
  const activity = useQuery({ queryKey: ["platform-activity", days, includeTest], queryFn: () => getPlatformActivity({ data: { days, includeTest } }), enabled: isSuper });
  const market = { days: MARKET_PERIOD, includeTest };
  const products = useQuery({ queryKey: ["platform-market-products", market], queryFn: () => getPlatformMarketProducts({ data: market }), enabled: isSuper });
  const prices = useQuery({ queryKey: ["platform-market-prices", market], queryFn: () => getPlatformMarketPrices({ data: market }), enabled: isSuper });
  const zones = useQuery({ queryKey: ["platform-market-zones", market], queryFn: () => getPlatformMarketZones({ data: market }), enabled: isSuper });
  const sellers = useQuery({ queryKey: ["platform-market-sellers", market], queryFn: () => getPlatformMarketSellers({ data: market }), enabled: isSuper });
  const usage = useQuery({ queryKey: ["platform-market-usage", MARKET_PERIOD], queryFn: () => getPlatformMarketUsage({ data: { days: MARKET_PERIOD } }), enabled: isSuper });

  if (!isSuper) {
    return (
      <>
        <p className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-base text-foreground"><Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />I numeri del Pannello e le analisi di mercato sono riservati al super amministratore.</p>
        <UpcomingDeadlines />
      </>
    );
  }

  const now = new Date();
  const tasks: Task[] = [];
  if (todo.data && todo.data.sell_pending > 0) tasks.push({ key: "vendo", label: "Richieste Vendo da approvare", count: todo.data.sell_pending, detail: waitingLabel(todo.data.sell_oldest_at, now), action: "Apri richieste", icon: ClipboardList });
  const daneaProblems = todo.data ? todo.data.danea_failed_24h + todo.data.danea_auth_failures_24h : 0;
  if (todo.data && daneaProblems > 0) tasks.push({ key: "danea", label: "Errori di sincronizzazione Danea", count: daneaProblems, detail: `Ultime 24 ore: invii non riusciti ${todo.data.danea_failed_24h}, accessi rifiutati ${todo.data.danea_auth_failures_24h}`, action: "Vedi dettaglio", icon: RefreshCw, section: "sincronizzazione" });
  const ordersTrend = activity.data ? liveTrend(activity.data.series, days, (day) => day.orders) : null;
  const t = today.data;
  const productRows = (products.data?.rows ?? []).slice(0, 5);
  const priceRows = (prices.data?.rows ?? []).slice(0, 4);
  const pages = (usage.data?.pages ?? []).slice(0, 5);
  const stop = [...(usage.data?.pages ?? [])].sort((a, b) => b.exit_percent - a.exit_percent)[0];
  const pageLabel = (key: string) => getPlatformUsagePageLabel(key as PlatformUsagePageKey);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-xl border border-border bg-card px-3 py-1">
        <p className="text-sm font-semibold text-foreground">Dati veri, in sola lettura. Ogni apertura è scritta nel registro.</p>
        <div className="flex min-h-11 items-center gap-2"><Switch id="home-test" checked={includeTest} onCheckedChange={setIncludeTest} /><Label htmlFor="home-test" className="text-sm">Includi aziende di prova</Label></div>
      </div>

      <Question step="a" title="Cosa richiede la tua attenzione adesso?">
        <ReadState loading={todo.isLoading} error={todo.isError} />
        {todo.data && (tasks.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-success/40 bg-success/15 p-4">
            <CheckCircle2 className="h-9 w-9 shrink-0 text-success" aria-hidden />
            <div><p className="text-xl font-bold text-foreground">Tutto a posto</p><p className="text-base text-muted-foreground">Nessuna richiesta Vendo in attesa e nessun errore Danea nelle ultime 24 ore.</p></div>
          </div>
        ) : <ul className="grid gap-2 lg:grid-cols-2">{tasks.map((task) => <TaskRow key={task.key} task={task} />)}</ul>)}
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {NO_SOURCE.map((item) => (
            <li key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-dashed border-border bg-card px-3 py-2">
              <span className="flex min-w-0 items-center gap-2 text-base font-semibold text-foreground"><item.icon className="h-5 w-5 shrink-0" aria-hidden />{item.label}</span>
              <Unavailable className="shrink-0" />
            </li>
          ))}
        </ul>
        <UpcomingDeadlines />
      </Question>

      <Question step="b" title="Come sta andando oggi">
        <ReadState loading={today.isLoading} error={today.isError} />
        {t && (
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            <Tile section="aziende" icon={Building2} label="Aziende attive" value={number(t.companies_active)} sub={`con ordini oggi ${number(t.working_today)} · ieri ${number(t.working_yesterday)}`} />
            <Tile section="ordini" icon={ShoppingCart} label="Ordini di oggi" value={number(t.orders_today)} sub={`ieri ${number(t.orders_yesterday)}`} />
            <Tile section="aziende" icon={UserPlus} label="Nuovi utenti" value={number(t.users_today)} sub={`ieri ${number(t.users_yesterday)}`} />
            <Tile section="uso" icon={MousePointerClick} label="Visite" value={number(t.visits_today)} sub={`ieri ${number(t.visits_yesterday)}`} />
            <Tile section="sincronizzazione" icon={RefreshCw} label="Ultimo aggiornamento Danea" value={whenLabel(t.danea_last_ok_at, now)} sub={t.danea_failed_24h > 0 ? `invii non riusciti in 24 ore: ${number(t.danea_failed_24h)}` : "nessun invio fallito in 24 ore"} alert={t.danea_failed_24h > 0} wide />
          </ul>
        )}
        <div className="home-chart-card mt-3 rounded-xl border border-border bg-card p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-xl font-bold text-foreground">Ordini</h3>
              {ordersTrend
                ? <p className="flex flex-wrap items-center gap-2 text-base text-foreground"><span className="font-display text-2xl font-bold tabular-nums">{number(ordersTrend.total)}</span><Delta comparison={ordersTrend.comparison} />{ordersTrend.before !== null && <span className="text-sm text-muted-foreground">prima {number(ordersTrend.before)}</span>}</p>
                : activity.data ? <Insufficient /> : null}
            </div>
            <ToggleGroup type="single" value={chartPeriod} onValueChange={(value) => { if (value === "7" || value === "30") setChartPeriod(value); }} aria-label="Periodo del grafico" variant="outline">
              <ToggleGroupItem value="7" className="min-h-11 px-3">7 giorni</ToggleGroupItem>
              <ToggleGroupItem value="30" className="min-h-11 px-3">30 giorni</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <ReadState loading={activity.isLoading} error={activity.isError} />
          {ordersTrend && <TrendChart points={ordersTrend.points} label="Ordini al giorno, periodo scelto e periodo precedente" className="mt-3" />}
          <div className="mt-2 flex flex-wrap justify-end gap-x-2">
            <Link to="/piattaforma-anteprima/$sezione" params={{ sezione: "ordini-nuovi" }} className={cn("flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold text-foreground underline-offset-4 hover:underline", FOCUS)}>Ordini nuovi<ArrowRight className="h-4 w-4" aria-hidden /></Link>
            <Link to="/piattaforma-anteprima/$sezione" params={{ sezione: "ordini" }} search={{ periodo: days }} className={cn("flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold text-foreground underline-offset-4 hover:underline", FOCUS)}>Apri il dettaglio degli ordini<ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </div>
        </div>
      </Question>

      <Question step="c" title="Cosa succede nel mercato" aside={<span className="hidden text-sm text-muted-foreground sm:inline">ultimi 30 giorni</span>}>
        <ul className="grid gap-3 lg:grid-cols-2">
          <MarketCard section="articoli" title="Articoli più venduti" sub="Righe d'ordine, tutte le aziende insieme">
            <ReadState loading={products.isLoading} error={products.isError} />
            {products.data && (productRows.length > 0
              ? <RankBars rows={productRows.map((row) => ({ label: row.name, attuale: row.lines }))} label="Articoli più ordinati" compact />
              : <Insufficient />)}
          </MarketCard>
          <MarketCard section="prezzi" title="Prezzo medio per articolo" sub="Media di tutte le aziende, mai il prezzo di una sola">
            <ReadState loading={prices.isLoading} error={prices.isError} />
            {prices.data && (priceRows.length > 0 ? (
              <ul className="divide-y divide-border">
                {priceRows.map((row) => (
                  <li key={`${row.name}|${row.unit}`} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1.5">
                    <span className="min-w-0 truncate text-base font-semibold text-foreground">{row.name}</span>
                    <span className="flex shrink-0 items-center gap-2 text-base tabular-nums text-foreground">{euro(row.price)}/{row.unit}<Delta comparison={guardedComparison(row.price, row.previous)} /></span>
                  </li>
                ))}
              </ul>
            ) : <Insufficient />)}
          </MarketCard>
          <MarketCard section="zone" title="Volumi per zona" sub="Ordini per provincia dell'acquirente">
            <ReadState loading={zones.isLoading} error={zones.isError} />
            {zones.data && (zones.data.rows.length > 0
              ? <RankBars rows={zones.data.rows.map((row) => ({ label: row.zone, attuale: row.orders }))} label="Ordini per provincia" compact />
              : <Insufficient />)}
            {zones.data && zones.data.rows.length > 0 && <HiddenNote count={zones.data.hidden} what="zone" />}
          </MarketCard>
          <MarketCard section="fornitori" title="Fornitori più attivi" sub="Quanti sono e quanto lavorano, senza nomi">
            <ReadState loading={sellers.isLoading} error={sellers.isError} />
            {sellers.data && (sellers.data.total !== null ? (
              <>
                <p className="font-display text-3xl font-bold tabular-nums text-foreground">{number(sellers.data.total)}<span className="ml-2 font-sans text-base font-normal text-muted-foreground">fornitori con ordini</span></p>
                <ul className="mt-2 space-y-1">
                  {sellers.data.bands.map((band) => (
                    <li key={band.label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-base text-foreground"><span className="min-w-0">{band.label}</span><span className="shrink-0 font-semibold tabular-nums">{band.sellers}</span></li>
                  ))}
                </ul>
              </>
            ) : <Insufficient />)}
          </MarketCard>
          <MarketCard section="uso" title="Come si muovono gli utenti" sub={stop ? `Ci si ferma più spesso su: ${pageLabel(stop.page_key)}` : "Pagine più usate"}>
            <ReadState loading={usage.isLoading} error={usage.isError} />
            {usage.data && (pages.length > 0
              ? <RankBars rows={pages.map((row) => ({ label: pageLabel(row.page_key), attuale: row.views }))} label="Pagine più aperte" compact />
              : <Unavailable>nessuna visita registrata nel periodo</Unavailable>)}
          </MarketCard>
        </ul>
      </Question>
    </>
  );
}
