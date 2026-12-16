import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, Bell, Building2, CheckCircle2, ClipboardList, LifeBuoy, Lock, MousePointerClick, RefreshCw, ShoppingCart, UserPlus } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { headerAttentionClass } from "@/components/navigation/header-attention";
import { cn } from "@/lib/utils";
import { UpcomingDeadlines } from "./calendar-preview";
import { Delta, Insufficient, number, euro, RankBars, TrendChart } from "./charts";
import { DEMO_DANEA, priceRows, productRanking, sellerBands, today, trend, usagePages, zoneRanking } from "./market-demo-data";
import { comparePeriods, guard, type Period } from "./market-rules";
import type { PreviewSection } from "./preview-sections";

const FOCUS = "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const MARKET_PERIOD: Period = 30;

type Task = { key: string; label: string; count: number; detail: string; action: string; icon: typeof Bell; section?: PreviewSection };

const TASKS: Task[] = [
  { key: "vendo", label: "Richieste Vendo da approvare", count: 3, detail: "La più vecchia aspetta da 2 giorni", action: "Apri richieste", icon: ClipboardList },
  { key: "assistenza", label: "Assistenza aperta", count: 2, detail: "1 senza risposta da ieri", action: "Apri assistenza", icon: LifeBuoy, section: "assistenza" },
  { key: "danea", label: "Errori di sincronizzazione Danea", count: 1, detail: "Ultimo invio di un'azienda non riuscito", action: "Vedi dettaglio", icon: RefreshCw, section: "sincronizzazione" },
  { key: "avvisi", label: "Avvisi non letti", count: 5, detail: "2 nuove aziende, 3 eventi", action: "Apri avvisi", icon: Bell, section: "avvisi" },
];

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
  const [allClear, setAllClear] = useState(false);
  const [chartPeriod, setChartPeriod] = useState<"7" | "30">("7");
  const tasks = allClear ? [] : TASKS;
  const orders = today("ordini");
  const companies = today("aziende");
  const users = today("utenti");
  const visits = today("visite");
  const ordersTrend = trend("ordini", chartPeriod === "7" ? 7 : 30);
  const products = productRanking(MARKET_PERIOD).filter((row) => row.shown.ok).slice(0, 5);
  const prices = priceRows(MARKET_PERIOD).slice(0, 4);
  const zones = zoneRanking(MARKET_PERIOD);
  const bands = sellerBands(MARKET_PERIOD);
  const sellers = bands.reduce((total, band) => total + band.companies, 0);
  const sellersTotal = guard(sellers, sellers);
  const pages = usagePages(MARKET_PERIOD).sort((a, b) => b.views - a.views).slice(0, 5);
  const stop = [...usagePages(MARKET_PERIOD)].sort((a, b) => b.exit - a.exit)[0];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-xl border border-dashed border-border bg-card px-3 py-1">
        <p className="text-sm font-semibold text-foreground">Anteprima con dati finti: nulla viene letto o salvato.</p>
        <div className="flex min-h-11 items-center gap-2"><Switch id="home-clear" checked={allClear} onCheckedChange={setAllClear} /><Label htmlFor="home-clear" className="text-sm">Prova «tutto a posto»</Label></div>
      </div>

      <Question step="a" title="Cosa richiede la tua attenzione adesso?">
        {tasks.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-success/40 bg-success/15 p-4">
            <CheckCircle2 className="h-9 w-9 shrink-0 text-success" aria-hidden />
            <div><p className="text-xl font-bold text-foreground">Tutto a posto</p><p className="text-base text-muted-foreground">Nessuna richiesta, avviso o problema da guardare adesso.</p></div>
          </div>
        ) : <ul className="grid gap-2 lg:grid-cols-2">{tasks.map((task) => <TaskRow key={task.key} task={task} />)}</ul>}
        <UpcomingDeadlines />
      </Question>

      <Question step="b" title="Come sta andando oggi">
        <ul className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          <Tile section="aziende" icon={Building2} label="Aziende attive" value={number(companies.value)} sub={`ieri ${number(companies.yesterday)}`} />
          <Tile section="ordini" icon={ShoppingCart} label="Ordini di oggi" value={number(orders.value)} sub={`ieri ${number(orders.yesterday)}`} />
          <Tile section="aziende" icon={UserPlus} label="Nuovi utenti" value={number(users.value)} sub="oggi" />
          <Tile section="uso" icon={MousePointerClick} label="Visite" value={number(visits.value)} sub={`ieri ${number(visits.yesterday)}`} />
          <Tile section="sincronizzazione" icon={RefreshCw} label="Ultimo aggiornamento Danea" value={DEMO_DANEA.last} sub={DEMO_DANEA.detail} alert={DEMO_DANEA.alert} wide />
        </ul>
        <div className="home-chart-card mt-3 rounded-xl border border-border bg-card p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-xl font-bold text-foreground">Ordini</h3>
              <p className="flex flex-wrap items-center gap-2 text-base text-foreground"><span className="font-display text-2xl font-bold tabular-nums">{number(ordersTrend.total)}</span><Delta comparison={ordersTrend.comparison} /><span className="text-sm text-muted-foreground">prima {number(ordersTrend.before)}</span></p>
            </div>
            <ToggleGroup type="single" value={chartPeriod} onValueChange={(value) => { if (value === "7" || value === "30") setChartPeriod(value); }} aria-label="Periodo del grafico" variant="outline">
              <ToggleGroupItem value="7" className="min-h-11 px-3">7 giorni</ToggleGroupItem>
              <ToggleGroupItem value="30" className="min-h-11 px-3">30 giorni</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <TrendChart points={ordersTrend.points} label="Ordini al giorno, periodo scelto e periodo precedente" className="mt-3" />
          <div className="mt-2 flex justify-end">
            <Link to="/piattaforma-anteprima/$sezione" params={{ sezione: "ordini" }} search={{ periodo: chartPeriod === "7" ? 7 : 30 }} className={cn("flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold text-foreground underline-offset-4 hover:underline", FOCUS)}>Apri il dettaglio degli ordini<ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </div>
        </div>
      </Question>

      <Question step="c" title="Cosa succede nel mercato" aside={<span className="hidden text-sm text-muted-foreground sm:inline">ultimi 30 giorni</span>}>
        {!isSuper ? (
          <p className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-base text-foreground"><Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />Le analisi di mercato sono riservate al super amministratore.</p>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            <MarketCard section="articoli" title="Articoli più venduti" sub="Righe d'ordine, tutte le aziende insieme">
              <RankBars rows={products.map((row) => ({ label: row.name, attuale: row.orderLines }))} label="Articoli più ordinati" compact />
            </MarketCard>
            <MarketCard section="prezzi" title="Prezzo medio per articolo" sub="Media di tutte le aziende, mai il prezzo di una sola">
              <ul className="divide-y divide-border">
                {prices.map((row) => (
                  <li key={row.id} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1.5">
                    <span className="min-w-0 truncate text-base font-semibold text-foreground">{row.name}</span>
                    {row.shown.ok
                      ? <span className="flex shrink-0 items-center gap-2 text-base tabular-nums text-foreground">{euro(row.shown.value)}/{row.unit}<Delta comparison={comparePeriods(row.price, row.previous)} /></span>
                      : <Insufficient className="shrink-0" />}
                  </li>
                ))}
              </ul>
            </MarketCard>
            <MarketCard section="zone" title="Volumi per zona" sub="Ordini per provincia">
              <RankBars rows={zones.filter((row) => row.shown.ok).map((row) => ({ label: row.name, attuale: row.orders }))} label="Ordini per provincia" compact />
              {zones.some((row) => !row.shown.ok) && <p className="mt-2 text-sm text-muted-foreground">{zones.filter((row) => !row.shown.ok).map((row) => row.name).join(", ")}: <Insufficient /></p>}
            </MarketCard>
            <MarketCard section="fornitori" title="Fornitori più attivi" sub="Quanti sono e quanto lavorano, senza nomi">
              {sellersTotal.ok ? <p className="font-display text-3xl font-bold tabular-nums text-foreground">{number(sellersTotal.value)}<span className="ml-2 font-sans text-base font-normal text-muted-foreground">fornitori con ordini</span></p> : <Insufficient />}
              <ul className="mt-2 space-y-1">
                {bands.map((band) => (
                  <li key={band.label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-base text-foreground"><span className="min-w-0">{band.label}</span>{guard(band.companies, band.companies).ok ? <span className="shrink-0 font-semibold tabular-nums">{band.companies}</span> : <Insufficient className="shrink-0" />}</li>
                ))}
              </ul>
            </MarketCard>
            <MarketCard section="uso" title="Come si muovono gli utenti" sub={stop ? `Ci si ferma più spesso su: ${stop.label}` : "Pagine più usate"}>
              <RankBars rows={pages.map((row) => ({ label: row.label, attuale: row.views }))} label="Pagine più aperte" compact />
            </MarketCard>
          </ul>
        )}
      </Question>
    </>
  );
}
