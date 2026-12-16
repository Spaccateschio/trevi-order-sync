import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ScrollText } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { markAlertsRead, PLATFORM_HOME_DEMO, type PlatformAlert, type PreviewView, type SupportTicket, type TicketStatus } from "../platform-home-demo-data";
import { AlertsView, SupportView, SyncView } from "../platform-home-mockup-sections";
import { Delta, euro, Explain, Insufficient, number, RankBars, ThresholdNote, TrendChart } from "./charts";
import { CalendarPreview } from "./calendar-preview";
import type { CalendarView } from "./calendar-rules";
import { ConsentPreview } from "./consent-preview";
import { DEMO_PRODUCTS, DEMO_USAGE_ROLES, priceRows, priceTrend, productRanking, sellerBands, trend, usagePages, zoneRanking } from "./market-demo-data";
import { comparePeriods, guard, PERIOD_LABEL, PERIODS, type Comparison, type Period } from "./market-rules";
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

function Orders({ period }: { period: Period }) {
  const data = trend("ordini", period);
  const sellers = trend("fornitori", period, "media");
  const perDay = Math.round(data.total / period);
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-3">
        <Kpi label="Ordini nel periodo" value={number(data.total)} comparison={data.comparison} before={number(data.before)} />
        <Kpi label="Media al giorno" value={number(perDay)} comparison={comparePeriods(perDay, Math.round(data.before / period))} />
        <Kpi label="Fornitori con ordini al giorno" value={number(sellers.total)} comparison={sellers.comparison} before={number(sellers.before)} />
      </ul>
      <ChartCard title="Andamento degli ordini" sub="Tutti gli ordini creati, tutte le aziende insieme"><TrendChart points={data.points} label="Ordini nel tempo" className="h-72" /></ChartCard>
      <Explain><p>La linea scura è il periodo scelto, quella ocra lo stesso numero di giorni subito prima.</p><p>Qui si contano solo gli ordini: nessun importo, nessun prodotto e nessun nome di azienda.</p></Explain>
    </>
  );
}

function Companies({ period }: { period: Period }) {
  const active = trend("aziende", period, "media");
  const users = trend("utenti", period);
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2">
        <Kpi label="Aziende attive al giorno (media)" value={number(active.total)} comparison={active.comparison} before={number(active.before)} />
        <Kpi label="Nuovi utenti nel periodo" value={number(users.total)} comparison={users.comparison} before={number(users.before)} />
      </ul>
      <ChartCard title="Aziende attive" sub="Aziende con almeno un ordine o un accesso nel giorno"><TrendChart points={active.points} label="Aziende attive nel tempo" /></ChartCard>
      <ChartCard title="Nuovi utenti"><TrendChart points={users.points} label="Nuovi utenti nel tempo" /></ChartCard>
      <Explain><p>Sono conteggi: per vedere chi è un'azienda o un utente si usano le schede Aziende e Utenti, con i soli dati anagrafici e di contatto.</p></Explain>
    </>
  );
}

function Products({ period }: { period: Period }) {
  const rows = productRanking(period);
  const shown = rows.filter((row) => row.shown.ok);
  return (
    <>
      <ChartCard title="Articoli più ordinati" sub="Righe d'ordine nel periodo scelto e nel precedente">
        {shown.length === 0 ? <Insufficient /> : <RankBars rows={shown.map((row) => ({ label: row.name, attuale: row.orderLines, precedente: row.previousLines }))} label="Articoli più ordinati con confronto" />}
      </ChartCard>
      <Rows head={["Articolo", "Righe d'ordine", "Confronto"]}>
        {rows.map((row) => row.shown.ok
          ? <Row key={row.id} name={row.name} note={`${number(row.quantity)} ${row.unit} in tutto`} value={number(row.orderLines)} comparison={comparePeriods(row.orderLines, row.previousLines)} />
          : <Row key={row.id} name={row.name} value={<Insufficient />} />)}
      </Rows>
      <ThresholdNote />
      <Explain><p>La classifica conta quante volte un articolo è stato ordinato, perché chili, casse e pezzi non si possono sommare fra loro.</p><p>Articoli con nomi diversi fra fornitori vengono avvicinati per nome: il raggruppamento è approssimativo.</p></Explain>
    </>
  );
}

function Prices({ period }: { period: Period }) {
  const rows = priceRows(period);
  const available = rows.filter((row) => row.shown.ok);
  const [productId, setProductId] = useState(available[0]?.id ?? "");
  const selected = available.find((row) => row.id === productId) ?? available[0];
  const product = DEMO_PRODUCTS.find((item) => item.id === selected?.id);
  return (
    <>
      <ChartCard title="Andamento del prezzo medio" sub="Media di tutte le aziende che hanno trattato l'articolo">
        {selected && product ? (
          <>
            <Select value={selected.id} onValueChange={setProductId}>
              <SelectTrigger aria-label="Articolo" className="min-h-11 w-full text-base sm:w-72"><SelectValue /></SelectTrigger>
              <SelectContent>{available.map((row) => <SelectItem key={row.id} value={row.id} className="min-h-11 text-base">{row.name} · €/{row.unit}</SelectItem>)}</SelectContent>
            </Select>
            <p className="mt-3 flex flex-wrap items-center gap-2"><span className="font-display text-3xl font-bold tabular-nums text-foreground">{euro(selected.price)}</span><span className="text-base text-muted-foreground">al {selected.unit}</span><Delta comparison={comparePeriods(selected.price, selected.previous)} /></p>
            <TrendChart points={priceTrend(product, period)} label={`Prezzo medio di ${selected.name}`} className="mt-2" zoom />
          </>
        ) : <Insufficient />}
      </ChartCard>
      <Rows head={["Articolo", "Prezzo medio", "Confronto"]}>
        {rows.map((row) => row.shown.ok
          ? <Row key={row.id} name={row.name} note={`prima ${euro(row.previous)}`} value={`${euro(row.shown.value)}/${row.unit}`} comparison={comparePeriods(row.price, row.previous)} />
          : <Row key={row.id} name={row.name} value={<Insufficient />} />)}
      </Rows>
      <ThresholdNote />
      <Explain><p>Il prezzo è una media pesata sulle quantità, per articolo e per unità di misura: unità diverse non vengono mai mescolate.</p><p>Non compare mai il listino o il prezzo di un singolo fornitore o cliente.</p></Explain>
    </>
  );
}

function Zones({ period }: { period: Period }) {
  const rows = zoneRanking(period);
  const shown = rows.filter((row) => row.shown.ok);
  return (
    <>
      <ChartCard title="Ordini per provincia" sub="Periodo scelto e periodo precedente">
        {shown.length === 0 ? <Insufficient /> : <RankBars rows={shown.map((row) => ({ label: row.name, attuale: row.orders, precedente: row.previousOrders }))} label="Ordini per provincia con confronto" />}
      </ChartCard>
      <Rows head={["Provincia", "Ordini", "Confronto"]}>
        {rows.map((row) => row.shown.ok
          ? <Row key={row.id} name={row.name} note={`${row.companies} aziende attive`} value={number(row.orders)} comparison={comparePeriods(row.orders, row.previousOrders)} />
          : <Row key={row.id} name={row.name} value={<Insufficient />} />)}
      </Rows>
      <ThresholdNote />
    </>
  );
}

function Sellers({ period }: { period: Period }) {
  const active = trend("fornitori", period, "media");
  const bands = sellerBands(period);
  const visible = bands.filter((band) => guard(band.companies, band.companies).ok);
  const total = bands.reduce((count, band) => count + band.companies, 0);
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2">
        <Kpi label="Fornitori con ordini al giorno (media)" value={number(active.total)} comparison={active.comparison} before={number(active.before)} />
        <Kpi label="Fornitori con ordini nel periodo" value={guard(total, total).ok ? number(total) : "dati insufficienti"} />
      </ul>
      <ChartCard title="Fornitori attivi nel tempo"><TrendChart points={active.points} label="Fornitori attivi nel tempo" /></ChartCard>
      <ChartCard title="Come si distribuisce l'attività" sub="Quanti fornitori per fascia di ordini ricevuti">
        {visible.length > 0 && <RankBars rows={visible.map((band) => ({ label: band.label.replace(/ \([^)]*\)/g, ""), attuale: band.companies }))} label="Fornitori per fascia di attività" />}
        <ul className="mt-2 divide-y divide-border">
          {bands.map((band) => <li key={band.label} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1 text-base text-foreground"><span className="min-w-0">{band.label}</span>{guard(band.companies, band.companies).ok ? <span className="shrink-0 font-semibold tabular-nums">{band.companies} fornitori</span> : <Insufficient className="shrink-0" />}</li>)}
        </ul>
      </ChartCard>
      <ThresholdNote />
      <Explain><p>Qui non c'è una classifica con i nomi: direbbe quanto vende ogni fornitore. Si vede solo quanti sono e come si distribuisce il lavoro.</p><p>Una fascia con meno di 5 fornitori viene unita a quella vicina, così non si può ricavare per differenza dal totale.</p></Explain>
    </>
  );
}

function Usage({ period }: { period: Period }) {
  const visits = trend("visite", period);
  const pages = usagePages(period).sort((a, b) => b.views - a.views);
  const stops = [...pages].sort((a, b) => b.exit - a.exit);
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2">
        <Kpi label="Visite nel periodo" value={number(visits.total)} comparison={visits.comparison} before={number(visits.before)} />
        <Kpi label="Pagina dove ci si ferma di più" value={stops[0]?.label ?? "—"} />
      </ul>
      <ChartCard title="Visite nel tempo"><TrendChart points={visits.points} label="Visite nel tempo" /></ChartCard>
      <ChartCard title="Pagine più usate" sub="Aperture nel periodo"><RankBars rows={pages.map((page) => ({ label: page.label, attuale: page.views }))} label="Pagine più aperte" /></ChartCard>
      <ChartCard title="Dove si fermano" sub="Su 100 visite, quante finiscono su quella pagina"><RankBars rows={stops.map((page) => ({ label: page.label, attuale: page.exit }))} label="Pagine dove finisce la visita" /></ChartCard>
      <Rows head={["Pagina", "Tempo medio", "Si fermano"]}>
        {pages.map((page) => (
          <li key={page.id} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 py-2 text-base text-foreground">
            <span className="min-w-0 truncate font-semibold">{page.label}</span>
            <span className="text-right tabular-nums">{Math.floor(page.seconds / 60)} min {page.seconds % 60} s</span>
            <span className="w-24 text-right tabular-nums">{page.exit}%</span>
          </li>
        ))}
      </Rows>
      <ChartCard title="Chi usa l'app" sub="Quota delle visite per ruolo"><RankBars rows={DEMO_USAGE_ROLES.map((row) => ({ label: row.role, attuale: row.share }))} label="Visite per ruolo" /></ChartCard>
      <Explain><p>Si registrano solo il ruolo, la pagina e il comando usato: mai l'utente, l'azienda, i testi cercati o i contenuti.</p><p>I dati d'uso verrebbero conservati per 13 mesi e poi cancellati da soli.</p></Explain>
    </>
  );
}

function ControlSection({ section }: { section: "avvisi" | "assistenza" | "sincronizzazione" }) {
  const navigate = useNavigate();
  const demo = PLATFORM_HOME_DEMO;
  const [alerts, setAlerts] = useState<PlatformAlert[]>(() => demo.alerts.map((alert) => ({ ...alert })));
  const [tickets, setTickets] = useState<SupportTicket[]>(() => demo.tickets.map((ticket) => ({ ...ticket, messages: [...ticket.messages] })));
  const home = () => void navigate({ to: "/piattaforma-anteprima" });
  const open = (view: PreviewView) => (view === "pannello" ? home() : void navigate({ to: "/piattaforma-anteprima/$sezione", params: { sezione: view } }));
  const reply = (id: string, text: string) => setTickets((current) => current.map((ticket) => ticket.id === id
    ? { ...ticket, status: ticket.status === "aperta" ? "in_lavorazione" : ticket.status, messages: [...ticket.messages, { id: `${id}-${ticket.messages.length + 1}`, from: "team", who: "Andrea Amato", text, when: "adesso" }] }
    : ticket));
  const setStatus = (id: string, status: TicketStatus) => setTickets((current) => current.map((ticket) => (ticket.id === id ? { ...ticket, status } : ticket)));
  if (section === "avvisi") return <AlertsView alerts={alerts} showSources={false} onBack={home} onRead={(ids) => setAlerts((current) => markAlertsRead(current, ids))} onOpenView={open} />;
  if (section === "assistenza") return <SupportView tickets={tickets} showSources={false} onBack={home} onReply={reply} onStatus={setStatus} />;
  return <SyncView sync={demo.sync} showSources={false} onBack={home} />;
}

const MARKET: Record<string, (props: { period: Period }) => ReactNode> = {
  ordini: Orders, aziende: Companies, articoli: Products, prezzi: Prices, zone: Zones, fornitori: Sellers, uso: Usage,
};

export function DetailPreview({ section, period, view, isSuper }: { section: PreviewSection; period: Period; view: CalendarView; isSuper: boolean }) {
  const meta = PREVIEW_SECTIONS[section];
  if (section === "avvisi" || section === "assistenza" || section === "sincronizzazione") return <ControlSection section={section} />;
  const Market = MARKET[section];
  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 space-y-4 duration-300 motion-reduce:animate-none">
      <div>
        <Link to="/piattaforma-anteprima" className={BACK}><ArrowLeft className="h-5 w-5" aria-hidden />Torna al Pannello</Link>
        <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-display text-2xl font-bold text-foreground">{meta.title}</h2>
          {meta.market && isSuper && <PeriodPicker section={section} period={period} />}
        </div>
      </div>
      {section === "consenso" ? <ConsentPreview /> : section === "calendario" ? <CalendarPreview view={view} /> : section === "post-it" ? <NotesPreview /> : !isSuper ? (
        <p className={cn(CARD, "text-base text-foreground")}>Le analisi di mercato sono riservate al super amministratore.</p>
      ) : Market ? (
        <>
          <Market key={period} period={period} />
          <p className="flex items-start gap-2 text-sm text-muted-foreground"><ScrollText className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Nella versione vera ogni apertura di questa pagina viene scritta nel registro della piattaforma.</p>
        </>
      ) : null}
    </div>
  );
}
