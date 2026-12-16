import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ScrollText } from "lucide-react";
import type { ReactNode } from "react";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  getPlatformActivity, getPlatformHomeToday, getPlatformHomeTodo, getPlatformMarketPrices, getPlatformMarketProducts,
  getPlatformMarketSellers, getPlatformMarketUsage, getPlatformMarketZones, getPlatformRecentOrders,
} from "@/lib/platform-analytics.functions";
import { describeAuditEvent } from "@/lib/platform-audit-labels";
import { listPlatformCompanies, listPlatformEvents, listPlatformUsers } from "@/lib/platform.functions";
import { getPlatformUsagePageLabel, type PlatformUsagePageKey } from "@/lib/platform-usage";
import { cn } from "@/lib/utils";
import { Delta, euro, Explain, HiddenNote, Insufficient, number, RankBars, ReadState, ThresholdNote, TrendChart, Unavailable } from "./charts";
import { CalendarPreview } from "./calendar-preview";
import type { CalendarView } from "./calendar-rules";
import { ConsentPreview } from "./consent-preview";
import { guardedComparison, liveTrend, shares, USAGE_KIND_LABELS, USAGE_ROLE_LABELS, whenLabel, type LiveTrend } from "./market-live";
import { useAnalysisLog, useIncludeTest, type AnalysisSection } from "./market-live-hooks";
import { PERIOD_LABEL, PERIODS, type Comparison, type Period } from "./market-rules";
import { PREVIEW_SECTIONS, type PreviewSection } from "./preview-sections";
import { NotesPreview } from "./sticky-notes";

const FOCUS = "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const CARD = "rounded-xl border border-border bg-card p-4";
const BACK = cn("-ml-2 flex min-h-11 w-fit items-center gap-2 rounded-md px-2 text-base font-semibold text-foreground hover:bg-muted", FOCUS);

function PeriodPicker({ section, period }: { section: PreviewSection; period: Period }) {
  return (
    <nav aria-label="Periodo" className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1 sm:inline-grid">
      {PERIODS.map((option) => (
        <Link key={option} to="/piattaforma-anteprima/$sezione" params={{ sezione: section }} search={{ periodo: option }} replace aria-current={option === period ? "true" : undefined}
          className={cn("flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg px-1 text-sm font-semibold sm:px-3 transition-colors motion-reduce:transition-none", FOCUS, option === period ? "bg-sidebar text-sidebar-foreground shadow-sm" : "text-foreground hover:bg-background")}>
          {PERIOD_LABEL[option]}
        </Link>
      ))}
    </nav>
  );
}

function Kpi({ label, value, comparison, before }: { label: string; value: string; comparison?: Comparison; before?: string }) {
  return (
    <li className={cn(CARD, "min-w-0")}>
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold leading-9 tabular-nums text-foreground">{value}</p>
      {comparison && <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><Delta comparison={comparison} />{before && <span>prima {before}</span>}</p>}
    </li>
  );
}

function ChartCard({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className={cn(CARD, "home-chart-card")}>
      <h3 className="font-display text-xl font-bold text-foreground">{title}</h3>
      {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Rows({ head, children }: { head: [string, string, string]; children: ReactNode }) {
  return (
    <div className={CARD}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-4 border-b border-border pb-2 text-sm font-semibold text-muted-foreground"><span>{head[0]}</span><span className="text-right">{head[1]}</span><span className="w-24 text-right">{head[2]}</span></div>
      <ul className="divide-y divide-border">{children}</ul>
    </div>
  );
}

function Row({ name, note, value, comparison }: { name: string; note?: string; value: ReactNode; comparison?: Comparison }) {
  return (
    <li className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 py-2">
      <span className="min-w-0"><span className="block truncate text-base font-semibold text-foreground">{name}</span>{note && <span className="block text-sm text-muted-foreground">{note}</span>}</span>
      <span className="text-right text-base tabular-nums text-foreground">{value}</span>
      <span className="flex w-24 justify-end">{comparison ? <Delta comparison={comparison} /> : <span className="text-sm text-muted-foreground">—</span>}</span>
    </li>
  );
}

type MarketProps = { period: Period; includeTest: boolean };
const INSUFFICIENT = "dati insufficienti";

function useActivity({ period, includeTest }: MarketProps) {
  return useQuery({ queryKey: ["platform-activity", period, includeTest], queryFn: () => getPlatformActivity({ data: { days: period, includeTest } }) });
}

function TrendKpi({ label, trend }: { label: string; trend: LiveTrend | null }) {
  return trend
    ? <Kpi label={label} value={number(trend.total)} comparison={trend.comparison} {...(trend.before !== null ? { before: number(trend.before) } : {})} />
    : <Kpi label={label} value={INSUFFICIENT} />;
}

function TrendCard({ title, sub, trend, label, tall = false }: { title: string; sub?: string; trend: LiveTrend | null; label: string; tall?: boolean }) {
  return <ChartCard title={title} {...(sub ? { sub } : {})}>{trend ? <TrendChart points={trend.points} label={label} {...(tall ? { className: "h-72" } : {})} /> : <Insufficient />}</ChartCard>;
}

function Orders(props: MarketProps) {
  const activity = useActivity(props);
  if (!activity.data) return <ReadState loading={activity.isLoading} error={activity.isError} />;
  const data = liveTrend(activity.data.series, props.period, (day) => day.orders);
  const sellers = liveTrend(activity.data.series, props.period, (day) => day.sellers, "media");
  const perDay = data ? Math.round(data.total / props.period) : null;
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-3">
        <TrendKpi label="Ordini nel periodo" trend={data} />
        <Kpi label="Media al giorno" value={perDay === null ? INSUFFICIENT : number(perDay)} {...(data && perDay !== null ? { comparison: guardedComparison(perDay, data.before === null ? null : Math.round(data.before / props.period)) } : {})} />
        <TrendKpi label="Fornitori con ordini al giorno (media)" trend={sellers} />
      </ul>
      <TrendCard title="Andamento degli ordini" sub="Ordini inviati, tutte le aziende insieme" trend={data} label="Ordini nel tempo" tall />
      <ThresholdNote />
      <Explain><p>La linea scura è il periodo scelto, quella ocra lo stesso numero di giorni subito prima.</p><p>Qui si contano solo gli ordini inviati (non le bozze e non gli annullati): nessun importo, nessun prodotto e nessun nome di azienda.</p></Explain>
    </>
  );
}

function Companies(props: MarketProps) {
  const activity = useActivity(props);
  if (!activity.data) return <ReadState loading={activity.isLoading} error={activity.isError} />;
  const active = liveTrend(activity.data.series, props.period, (day) => day.companies, "media");
  const users = liveTrend(activity.data.series, props.period, (day) => day.users);
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2">
        <TrendKpi label="Aziende con ordini al giorno (media)" trend={active} />
        <TrendKpi label="Nuovi utenti nel periodo" trend={users} />
      </ul>
      <TrendCard title="Aziende al lavoro" sub="Aziende con almeno un ordine inviato nel giorno, come acquirente o come fornitore" trend={active} label="Aziende con ordini nel tempo" />
      <TrendCard title="Nuovi utenti" trend={users} label="Nuovi utenti nel tempo" />
      <Explain><p>Sono conteggi: per vedere chi è un'azienda o un utente si usano le schede Aziende e Utenti, con i soli dati anagrafici e di contatto.</p><p>Gli accessi non sono legati all'azienda, quindi «al lavoro» significa «ha inviato o ricevuto un ordine».</p></Explain>
    </>
  );
}

function Products({ period, includeTest }: MarketProps) {
  const query = useQuery({ queryKey: ["platform-market-products", { days: period, includeTest }], queryFn: () => getPlatformMarketProducts({ data: { days: period, includeTest } }) });
  if (!query.data) return <ReadState loading={query.isLoading} error={query.isError} />;
  const rows = query.data.rows;
  const compare = rows.every((row) => row.previous_lines !== null);
  return (
    <>
      <ChartCard title="Articoli più ordinati" sub="Righe d'ordine nel periodo scelto e nel precedente">
        {rows.length === 0 ? <Insufficient /> : <RankBars rows={rows.slice(0, 12).map((row) => ({ label: row.name, attuale: row.lines, ...(compare && row.previous_lines !== null ? { precedente: row.previous_lines } : {}) }))} label="Articoli più ordinati" />}
      </ChartCard>
      {rows.length > 0 && (
        <Rows head={["Articolo", "Righe d'ordine", "Confronto"]}>
          {rows.map((row) => <Row key={`${row.name}|${row.unit}`} name={row.name} note={`${number(row.quantity)} ${row.unit} in tutto · ${row.companies} aziende`} value={number(row.lines)} comparison={guardedComparison(row.lines, row.previous_lines)} />)}
        </Rows>
      )}
      <HiddenNote count={query.data.hidden} what="articoli" />
      <ThresholdNote />
      <Explain><p>La classifica conta quante volte un articolo è stato ordinato, perché chili, casse e pezzi non si possono sommare fra loro.</p><p>Gli articoli sono raggruppati per nome scritto sulla riga d'ordine: nomi diversi restano righe diverse.</p></Explain>
    </>
  );
}

function Prices({ period, includeTest }: MarketProps) {
  const query = useQuery({ queryKey: ["platform-market-prices", { days: period, includeTest }], queryFn: () => getPlatformMarketPrices({ data: { days: period, includeTest } }) });
  if (!query.data) return <ReadState loading={query.isLoading} error={query.isError} />;
  const rows = query.data.rows;
  return (
    <>
      {rows.length === 0 ? <div className={CARD}><Insufficient /></div> : (
        <Rows head={["Articolo", "Prezzo medio", "Confronto"]}>
          {rows.map((row) => (
            <Row key={`${row.name}|${row.unit}`} name={row.name}
              note={[row.previous !== null ? `prima ${euro(row.previous)}` : null, row.ordered !== null ? `ordinato indicativo ${euro(row.ordered)}` : null, `${row.companies} aziende`, row.few_sellers ? "pochi venditori" : null].filter(Boolean).join(" · ")}
              value={`${euro(row.price)}/${row.unit}`} comparison={guardedComparison(row.price, row.previous)} />
          ))}
        </Rows>
      )}
      <HiddenNote count={query.data.hidden} what="articoli" />
      <div className={CARD}><p className="text-base font-semibold text-foreground">Andamento nel tempo per articolo</p><Unavailable className="mt-1">non ancora disponibile: ogni punto del grafico richiede almeno 5 aziende</Unavailable></div>
      <ThresholdNote />
      <Explain><p>Il prezzo è quello dei documenti di consegna, media pesata sulle quantità, per articolo e per unità di misura: unità diverse non vengono mai mescolate.</p><p>«Ordinato indicativo» è la media dei prezzi scritti sulle righe d'ordine. «Pochi venditori» avvisa che la media nasce da meno di 3 fornitori.</p><p>Non compare mai il listino o il prezzo di un singolo fornitore o cliente.</p></Explain>
    </>
  );
}

function Zones({ period, includeTest }: MarketProps) {
  const query = useQuery({ queryKey: ["platform-market-zones", { days: period, includeTest }], queryFn: () => getPlatformMarketZones({ data: { days: period, includeTest } }) });
  if (!query.data) return <ReadState loading={query.isLoading} error={query.isError} />;
  const rows = query.data.rows;
  const compare = rows.every((row) => row.previous_orders !== null);
  return (
    <>
      <ChartCard title="Ordini per provincia" sub="Provincia di consegna dell'azienda acquirente">
        {rows.length === 0 ? <Insufficient /> : <RankBars rows={rows.map((row) => ({ label: row.zone, attuale: row.orders, ...(compare && row.previous_orders !== null ? { precedente: row.previous_orders } : {}) }))} label="Ordini per provincia" />}
      </ChartCard>
      {rows.length > 0 && (
        <Rows head={["Provincia", "Ordini", "Confronto"]}>
          {rows.map((row) => <Row key={row.zone} name={row.zone} note={`${row.companies} aziende`} value={number(row.orders)} comparison={guardedComparison(row.orders, row.previous_orders)} />)}
        </Rows>
      )}
      <HiddenNote count={query.data.hidden} what="zone" />
      <ThresholdNote />
    </>
  );
}

function Sellers(props: MarketProps) {
  const activity = useActivity(props);
  const query = useQuery({ queryKey: ["platform-market-sellers", { days: props.period, includeTest: props.includeTest }], queryFn: () => getPlatformMarketSellers({ data: { days: props.period, includeTest: props.includeTest } }) });
  if (!query.data || !activity.data) return <ReadState loading={query.isLoading || activity.isLoading} error={query.isError || activity.isError} />;
  const active = liveTrend(activity.data.series, props.period, (day) => day.sellers, "media");
  const { total, bands } = query.data;
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2">
        <TrendKpi label="Fornitori con ordini al giorno (media)" trend={active} />
        <Kpi label="Fornitori con ordini nel periodo" value={total === null ? INSUFFICIENT : number(total)} />
      </ul>
      <TrendCard title="Fornitori attivi nel tempo" trend={active} label="Fornitori attivi nel tempo" />
      <ChartCard title="Come si distribuisce l'attività" sub="Quanti fornitori per fascia di ordini ricevuti">
        {total === null ? <Insufficient /> : (
          <>
            <RankBars rows={bands.map((band) => ({ label: band.label.replace(/ \([^)]*\)/g, ""), attuale: band.sellers }))} label="Fornitori per fascia di attività" />
            <ul className="mt-2 divide-y divide-border">
              {bands.map((band) => <li key={band.label} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1 text-base text-foreground"><span className="min-w-0">{band.label}</span><span className="shrink-0 font-semibold tabular-nums">{band.sellers} fornitori</span></li>)}
            </ul>
          </>
        )}
      </ChartCard>
      <ThresholdNote />
      <Explain><p>Qui non c'è una classifica con i nomi: direbbe quanto vende ogni fornitore. Si vede solo quanti sono e come si distribuisce il lavoro.</p><p>Una fascia con meno di 5 fornitori viene unita a quella vicina, così non si può ricavare per differenza dal totale.</p><p>Si contano solo i fornitori che sono aziende della piattaforma.</p></Explain>
    </>
  );
}

function Usage(props: MarketProps) {
  const activity = useActivity(props);
  const query = useQuery({ queryKey: ["platform-market-usage", props.period], queryFn: () => getPlatformMarketUsage({ data: { days: props.period } }) });
  if (!query.data || !activity.data) return <ReadState loading={query.isLoading || activity.isLoading} error={query.isError || activity.isError} />;
  const visits = liveTrend(activity.data.series, props.period, (day) => day.visits);
  const label = (key: string) => getPlatformUsagePageLabel(key as PlatformUsagePageKey);
  const pages = query.data.pages;
  const stops = [...pages].sort((a, b) => b.exit_percent - a.exit_percent);
  const roles = shares(query.data.roles.map((row) => ({ label: USAGE_ROLE_LABELS[row.role] ?? row.role, visits: row.visits })));
  const kinds = shares(query.data.kinds.map((row) => ({ label: USAGE_KIND_LABELS[row.kind] ?? row.kind, visits: row.visits })));
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2">
        <Kpi label="Visite nel periodo" value={number(query.data.visits)} comparison={guardedComparison(query.data.visits, query.data.previous_visits)} before={number(query.data.previous_visits)} />
        <Kpi label="Pagina dove ci si ferma di più" value={stops[0] ? label(stops[0].page_key) : "—"} />
      </ul>
      {pages.length === 0 ? <div className={CARD}><Unavailable>nessuna visita registrata nel periodo: si contano solo gli utenti che hanno accettato l'informativa</Unavailable></div> : (
        <>
          <TrendCard title="Visite nel tempo" trend={visits} label="Visite nel tempo" />
          <ChartCard title="Pagine più usate" sub="Aperture nel periodo"><RankBars rows={pages.map((page) => ({ label: label(page.page_key), attuale: page.views }))} label="Pagine più aperte" /></ChartCard>
          <ChartCard title="Dove si fermano" sub="Su 100 visite, quante finiscono su quella pagina"><RankBars rows={stops.map((page) => ({ label: label(page.page_key), attuale: page.exit_percent }))} label="Pagine dove finisce la visita" /></ChartCard>
          <Rows head={["Pagina", "Tempo medio", "Si fermano"]}>
            {pages.map((page) => (
              <li key={page.page_key} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 py-2 text-base text-foreground">
                <span className="min-w-0 truncate font-semibold">{label(page.page_key)}</span>
                <span className="text-right tabular-nums">{Math.floor(page.seconds / 60)} min {page.seconds % 60} s</span>
                <span className="w-24 text-right tabular-nums">{page.exit_percent}%</span>
              </li>
            ))}
          </Rows>
          <ChartCard title="Chi usa l'app" sub="Quota delle visite per ruolo">{roles.length > 0 ? <RankBars rows={roles.map((row) => ({ label: row.label, attuale: row.share }))} label="Visite per ruolo" /> : <Unavailable />}</ChartCard>
          <ChartCard title="Che tipo di azienda" sub="Quota delle visite per tipo di azienda">{kinds.length > 0 ? <RankBars rows={kinds.map((row) => ({ label: row.label, attuale: row.share }))} label="Visite per tipo di azienda" /> : <Unavailable />}</ChartCard>
        </>
      )}
      <Explain><p>Si registrano solo il ruolo, il tipo di azienda, la pagina e il comando usato: mai l'utente, l'azienda, i testi cercati o i contenuti.</p><p>Si contano solo gli utenti che hanno accettato l'informativa. I dati d'uso sono conservati per 13 mesi e poi cancellati da soli, ogni notte.</p><p>Un ruolo con meno di 5 visite finisce in «Altri». La Home non è ancora tra le pagine contate.</p></Explain>
    </>
  );
}

function RecentOrders({ includeTest }: { includeTest: boolean }) {
  const query = useQuery({ queryKey: ["platform-recent-orders", includeTest], queryFn: () => getPlatformRecentOrders({ data: { includeTest } }) });
  if (!query.data) return <ReadState loading={query.isLoading} error={query.isError} />;
  const now = new Date();
  return (
    <>
      {query.data.length === 0 ? <div className={CARD}><p className="text-base text-muted-foreground">Nessun ordine inviato.</p></div> : (
        <div className={CARD}>
          <div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] gap-x-4 border-b border-border pb-2 text-sm font-semibold text-muted-foreground"><span className="w-24">Ora</span><span>Acquirente</span><span>Fornitore</span></div>
          <ul className="divide-y divide-border">
            {query.data.map((order, index) => (
              <li key={`${order.sent_at}-${index}`} className="grid min-h-11 grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-4 py-2 text-base text-foreground">
                <span className="w-24 tabular-nums text-muted-foreground">{whenLabel(order.sent_at, now)}</span>
                <span className="min-w-0 break-words font-semibold">{order.buyer}</span>
                <span className="min-w-0 break-words">{order.seller ?? "—"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Explain><p>Gli ultimi 100 ordini inviati: solo quando, chi ha ordinato e a chi. Nessun importo e nessuna riga d'ordine.</p></Explain>
    </>
  );
}

/** Registro reale: ogni riga tradotta dall'unica tabella di frasi; un'azione non tradotta mostra il nome tecnico leggibile. */
function Registry() {
  const events = useQuery({ queryKey: ["platform-events"], queryFn: () => listPlatformEvents() });
  const users = useQuery({ queryKey: ["platform-users"], queryFn: () => listPlatformUsers() });
  const companies = useQuery({ queryKey: ["platform-companies"], queryFn: () => listPlatformCompanies() });
  if (!events.data) return <ReadState loading={events.isLoading} error={events.isError} />;
  const userName = new Map((users.data ?? []).map((user) => [user.id, user.name]));
  const companyName = new Map((companies.data ?? []).map((company) => [company.id, company.name]));
  const text = (value: unknown) => (typeof value === "string" ? value : null);
  const now = new Date();
  return (
    <>
      {events.data.length === 0 ? <div className={CARD}><p className="text-base text-muted-foreground">Nessuna azione registrata.</p></div> : (
        <ul className={cn(CARD, "divide-y divide-border py-1")}>
          {events.data.map((event) => {
            const details = event.details !== null && typeof event.details === "object" && !Array.isArray(event.details) ? (event.details as Record<string, unknown>) : {};
            const described = describeAuditEvent(event, {
              actor: event.actor_user_id ? (userName.get(event.actor_user_id) ?? null) : null,
              person: userName.get(text(details["user_id"]) ?? "") ?? null,
              company: companyName.get(text(details["company_id"]) ?? "") ?? null,
            });
            return (
              <li key={event.id} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 py-2">
                <span className="min-w-0"><span className="block break-words text-base text-foreground">{described.text}</span>{described.reason && <span className="block text-sm text-muted-foreground">Motivo: {described.reason}</span>}</span>
                <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{whenLabel(event.created_at, now)}</span>
              </li>
            );
          })}
        </ul>
      )}
      <Explain><p>Le ultime 200 azioni compiute nell'area amministratore, comprese le aperture delle analisi.</p></Explain>
    </>
  );
}

function SyncStatus({ includeTest }: { includeTest: boolean }) {
  const todo = useQuery({ queryKey: ["platform-home-todo"], queryFn: () => getPlatformHomeTodo() });
  const today = useQuery({ queryKey: ["platform-home-today", includeTest], queryFn: () => getPlatformHomeToday({ data: { includeTest } }) });
  if (!todo.data || !today.data) return <ReadState loading={todo.isLoading || today.isLoading} error={todo.isError || today.isError} />;
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2">
        <Kpi label="Ultimo invio Danea riuscito" value={whenLabel(today.data.danea_last_ok_at, new Date())} />
        <Kpi label="Invii non riusciti (24 ore)" value={number(todo.data.danea_failed_24h)} />
        <Kpi label="Articoli con problemi (24 ore)" value={number(todo.data.danea_issues_24h)} />
        <Kpi label="Accessi rifiutati (24 ore)" value={number(todo.data.danea_auth_failures_24h)} />
      </ul>
      <Explain><p>Sono solo conteggi di tutta la piattaforma. Il dettaglio di ogni invio resta nella pagina Danea dell'azienda interessata.</p></Explain>
    </>
  );
}

const MARKET: Record<string, (props: MarketProps) => ReactNode> = {
  ordini: Orders, aziende: Companies, articoli: Products, prezzi: Prices, zone: Zones, fornitori: Sellers, uso: Usage,
};
const LOGGED: Partial<Record<PreviewSection, AnalysisSection>> = {
  ordini: "ordini", aziende: "aziende", articoli: "articoli", prezzi: "prezzi", zone: "zone", fornitori: "fornitori", uso: "uso", "ordini-nuovi": "ordini-nuovi",
};

export function DetailPreview({ section, period, view, isSuper }: { section: PreviewSection; period: Period; view: CalendarView; isSuper: boolean }) {
  const meta = PREVIEW_SECTIONS[section];
  const [includeTest, setIncludeTest] = useIncludeTest();
  useAnalysisLog(isSuper ? (LOGGED[section] ?? null) : null);
  const Market = MARKET[section];
  const reads = Boolean(Market) || section === "ordini-nuovi" || section === "sincronizzazione";
  if (section === "registro") {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-2 space-y-4 duration-300 motion-reduce:animate-none">
        <div><Link to="/piattaforma-anteprima" className={BACK}><ArrowLeft className="h-5 w-5" aria-hidden />Torna al Pannello</Link><h2 className="mt-1 font-display text-2xl font-bold text-foreground">{meta.title}</h2></div>
        <Registry />
      </div>
    );
  }
  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 space-y-4 duration-300 motion-reduce:animate-none">
      <div>
        <Link to="/piattaforma-anteprima" className={BACK}><ArrowLeft className="h-5 w-5" aria-hidden />Torna al Pannello</Link>
        <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-display text-2xl font-bold text-foreground">{meta.title}</h2>
          {meta.market && isSuper && <PeriodPicker section={section} period={period} />}
        </div>
        {reads && isSuper && section !== "uso" && (
          <div className="mt-2 flex min-h-11 items-center gap-2"><Switch id="detail-test" checked={includeTest} onCheckedChange={setIncludeTest} /><Label htmlFor="detail-test" className="text-sm">Includi aziende di prova</Label></div>
        )}
      </div>
      {section === "consenso" ? <ConsentPreview /> : section === "calendario" ? <CalendarPreview view={view} /> : section === "post-it" ? <NotesPreview /> : section === "avvisi" || section === "assistenza" ? (
        <div className={CARD}><p className="text-base font-semibold text-foreground">{meta.title}</p><Unavailable className="mt-1">non ancora disponibile: questa area non ha ancora dati reali</Unavailable></div>
      ) : !isSuper ? (
        <p className={cn(CARD, "text-base text-foreground")}>Questi numeri sono riservati al super amministratore.</p>
      ) : section === "ordini-nuovi" ? <RecentOrders includeTest={includeTest} /> : section === "sincronizzazione" ? <SyncStatus includeTest={includeTest} /> : Market ? (
        <>
          <Market key={`${period}-${includeTest}`} period={period} includeTest={includeTest} />
          <p className="flex items-start gap-2 text-sm text-muted-foreground"><ScrollText className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Ogni apertura di questa pagina viene scritta nel registro della piattaforma.</p>
        </>
      ) : null}
    </div>
  );
}
