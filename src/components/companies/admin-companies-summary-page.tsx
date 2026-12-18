import { Fragment, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarRange, ChevronDown, ChevronRight, Info } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { useOpenCompany } from "@/components/app-shell";

import { AdminDashboardCustomize } from "@/components/companies/admin-dashboard-customize";
import { AdminScopeRecords } from "@/components/companies/admin-scope-records";
import { useAdminDashboardLayout } from "@/components/companies/use-admin-dashboard-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIdentity } from "@/hooks/use-identity";
import {
  bucketSeries, bucketSeriesByCompany, countTotal, documentKind, monthOptions, monthRange, periodLabel, periodPresets, purchaseTotals, resolvePeriod, romeToday,
  type SummaryMovement, type SummaryProduct, type SummarySearch,
} from "@/lib/admin-companies-summary";
import { visibleBlocks } from "@/lib/admin-dashboard-layout";
import { scopeCompanyColor, selectedAdminScopeCompany, sortScopeCompanies } from "@/lib/company-scope";
import { getAdminCompaniesSummary } from "@/lib/admin-companies-summary.functions";

const EURO = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const QTY = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });
const MONTH = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric", timeZone: "UTC" });
const MONTH_SHORT = new Intl.DateTimeFormat("it-IT", { month: "short", year: "2-digit", timeZone: "UTC" });
const euro = (value: number | null) => (value === null ? "—" : EURO.format(value));
const shortDay = (day: string | null) => (day ? `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(2, 4)}` : "—");
const monthLabel = (month: string) => MONTH.format(new Date(`${month}-01T12:00:00Z`));
const ALL = "tutte";
const chartConfig = { total: { label: "Acquisti", color: "var(--chart-1)" } } satisfies ChartConfig;
const companyColor = scopeCompanyColor;
const DETAIL_TITLE: Record<string, string> = {
  spese: "Spese: prodotti acquistati e prezzi", documenti: "Fatture e documenti", daPagare: "Documenti da pagare", liste: "Liste e inventari", inventari: "Liste e inventari",
  perAzienda: "Per azienda", prodotti: "Prodotti più acquistati e prezzi", attivita: "Chi ha fatto cosa", movimenti: "Movimenti recenti", venduti: "Prodotti più venduti",
};
const countLabel = (value: number | null) => (value === null ? "—" : String(value));
const MOVEMENT_LABEL: Record<SummaryMovement["kind"], string> = { ddt: "DDT ricevuto", fattura: "Fattura", ordine: "Ordine inviato" };

/** Riquadro piccolo: con `onOpen` diventa un pulsante che apre il dettaglio. */
function Tile({ label, value, note, onOpen }: { label: string; value: string; note?: string; onOpen?: (() => void) | undefined }) {
  const body = (
    <>
      <span className="block truncate text-xs text-muted-foreground">{label}</span>
      <span className="block truncate text-base font-semibold tabular-nums sm:text-lg">{value}</span>
      {note ? <span className="block truncate text-xs text-muted-foreground">{note}</span> : null}
    </>
  );
  if (!onOpen) return <Card><CardContent className="p-3">{body}</CardContent></Card>;
  return (
    <button type="button" onClick={onOpen} className="relative block w-full min-w-0 cursor-pointer rounded-xl border border-border bg-card p-3 pr-7 text-left shadow-xs transition-colors hover:border-primary/60 hover:bg-muted/50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
      {body}
      <ChevronRight className="absolute right-2 top-3 h-4 w-4 text-primary" aria-hidden="true" />
    </button>
  );
}

/** Spiegazione chiusa dietro una «i»: si legge solo al tocco. */
function InfoHint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild><Button type="button" size="icon" variant="ghost" className="h-6 w-6 shrink-0" aria-label={label}><Info className="h-3.5 w-3.5" aria-hidden="true" /></Button></PopoverTrigger>
      <PopoverContent align="start" className="border-2 border-primary/35 text-sm text-popover-foreground">{children}</PopoverContent>
    </Popover>
  );
}

/** Un solo pulsante per il periodo: scorciatoie, mesi precedenti oppure due date a scelta. */
function PeriodMenu({ period, today, onPick }: { period: { from: string; to: string }; today: string; onPick: (range: { from: string; to: string }) => void }) {
  const [custom, setCustom] = useState(false);
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);
  const label = periodLabel(period, today);
  const isCurrent = (range: { from: string; to: string }) => range.from === period.from && range.to === period.to;
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" aria-label={`Periodo: ${label}`} className="h-9 min-w-0 justify-between gap-0.5 px-1.5 text-xs font-medium sm:gap-1 sm:px-3 sm:text-sm">
            <CalendarRange className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" /><span className="min-w-0 flex-1 truncate text-left">{label}</span><ChevronDown className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-[70dvh] w-56 overflow-y-auto border-2 border-primary/35 text-popover-foreground">
          <DropdownMenuLabel>Periodo</DropdownMenuLabel>
          {periodPresets(today).map((preset) => <DropdownMenuItem key={preset.key} onSelect={() => onPick(preset)} className={isCurrent(preset) ? "font-semibold" : undefined}>{preset.label}</DropdownMenuItem>)}
          <DropdownMenuSeparator className="h-0.5 bg-primary/40" />
          {monthOptions(today, 14).slice(2).map((value) => { const range = monthRange(value); return <DropdownMenuItem key={value} onSelect={() => onPick(range)} className={isCurrent(range) ? "font-semibold" : undefined}>{periodLabel(range, "0000-00-00")}</DropdownMenuItem>; })}
          <DropdownMenuSeparator className="h-0.5 bg-primary/40" />
          <DropdownMenuItem onSelect={() => { setFrom(period.from); setTo(period.to); setCustom(true); }}>Da… a…</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={custom} onOpenChange={setCustom}>
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-sm border-2 border-primary text-foreground">
          <DialogHeader className="text-left"><DialogTitle>Scegli il periodo</DialogTitle><DialogDescription className="text-foreground/80">Dal primo all'ultimo giorno da guardare.</DialogDescription></DialogHeader>
          <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); if (from && to) { onPick({ from, to }); setCustom(false); } }}>
            <div className="grid grid-cols-2 gap-2">
              <label className="grid min-w-0 gap-1 text-xs font-medium">Dal<Input type="date" aria-label="Dal" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} /></label>
              <label className="grid min-w-0 gap-1 text-xs font-medium">Al<Input type="date" aria-label="Al" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} /></label>
            </div>
            <Button type="submit" disabled={!from || !to}>Applica</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ProductRows({ rows, withPrices }: { rows: readonly SummaryProduct[]; withPrices: boolean }) {
  if (!rows.length) return <p className="p-3 text-sm text-muted-foreground">Nessun documento nel periodo.</p>;
  return (
    <ol className="divide-y">
      {rows.map((row, index) => (
        <li key={`${row.code}|${row.unit ?? ""}|${row.supplier ?? ""}`} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-1.5 p-2 text-xs leading-4 sm:gap-2 sm:p-3 sm:text-sm sm:leading-5">
          <span className="w-5 text-[11px] tabular-nums text-muted-foreground sm:text-xs">{index + 1}.</span>
          <span className="min-w-0">
            <span className="block break-words font-medium sm:truncate">{row.description ?? row.code}</span>
            <span className="block break-words text-[11px] text-muted-foreground sm:truncate sm:text-xs">{[row.code, row.supplier].filter(Boolean).join(" · ")}</span>
            {withPrices ? <span className="block break-words text-[11px] text-muted-foreground sm:truncate sm:text-xs">Ultimo prezzo {euro(row.lastPrice)} · medio {euro(row.averagePrice)}{row.unit ? ` / ${row.unit}` : ""}</span> : null}
          </span>
          <span className="max-w-20 min-w-0 text-right sm:max-w-none">
            <span className="block break-words font-medium tabular-nums">{QTY.format(row.quantity)}{row.unit ? ` ${row.unit}` : ""}</span>
            <span className="block text-[11px] tabular-nums text-muted-foreground sm:text-xs">{euro(row.total)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Riepilogo di sola lettura per l'amministratore: mette insieme le sue aziende. Nessun comando scrive dati. */
export function AdminCompaniesSummaryPage({ search, onSearch }: { search: SummarySearch; onSearch: (next: SummarySearch) => void }) {
  const identity = useIdentity();
  const adminCompanies = (identity.data?.memberships ?? []).filter((membership) => membership.roles.includes("amministratore"));
  const today = romeToday();
  const section = search.sezione && ["spese", "liste", "attivita", "movimenti"].includes(search.sezione) ? search.sezione : null;
  const period = resolvePeriod(search, today);
  const selected = adminCompanies.find((membership) => membership.companyId === search.azienda)?.companyId;
  const selectedScope = search.ambito === "tutte" && adminCompanies.length > 1 ? selectedAdminScopeCompany(adminCompanies, search.azienda) : null;
  const openCompany = useOpenCompany();
  const { layout, setLayout } = useAdminDashboardLayout(identity.data?.userId);
  const [detail, setDetail] = useState<string | null>(null);
  const fetchSummary = useServerFn(getAdminCompaniesSummary);
  const summary = useQuery({
    queryKey: ["admin-companies-summary", identity.data?.userId, selected ?? ALL, period.from, period.to],
    enabled: adminCompanies.length > 0 && section !== "attivita",
    queryFn: () => fetchSummary({ data: { from: period.from, to: period.to, ...(selected ? { companyId: selected } : {}) } }),
  });

  if (identity.isLoading) return <p className="text-sm text-muted-foreground">Caricamento…</p>;
  if (!adminCompanies.length) {
    return <Card><CardContent className="p-4 text-sm"><p className="font-medium">Pagina riservata all'amministratore</p><p className="text-muted-foreground">Il riepilogo delle aziende è visibile solo a chi è amministratore di almeno un'azienda.</p></CardContent></Card>;
  }

  const data = summary.data;
  const names = new Map((data?.companies ?? []).map((company) => [company.id, company.name]));
  const totals = purchaseTotals(data?.byCompany ?? []);
  const series = bucketSeries(data?.daily ?? [], period.from, period.to);
  const hasSeries = series.points.some((point) => point.documents > 0);
  // Grafico diviso per azienda solo guardando più aziende insieme e solo se il dato per azienda è arrivato.
  const orderedCompanies = sortScopeCompanies(data?.companies ?? [], (company) => company.name);
  const topTotal = Math.max(0, ...(data?.byCompany ?? []).map((row) => row.total ?? 0));
  const stackCompanies = !selected && data && data.companies.length > 1 && data.dailyByCompany ? orderedCompanies : null;
  const stacked = stackCompanies && data?.dailyByCompany ? bucketSeriesByCompany(data.dailyByCompany, stackCompanies.map((company) => company.id), period.from, period.to) : null;
  const stackConfig: ChartConfig = Object.fromEntries((stackCompanies ?? []).map((company, index) => [`a${index}`, { label: company.name, color: companyColor(index) }]));
  const lists = countTotal(data?.lists ?? null);
  const inventories = countTotal(data?.inventories ?? null);
  const perCompanyCount = (rows: readonly { companyId: string; count: number }[] | null | undefined, companyId: string) => (rows ? String(rows.find((row) => row.companyId === companyId)?.count ?? 0) : "—");
  const tick = (key: string) => (series.grain === "giorno" ? key.slice(8, 10) : MONTH_SHORT.format(new Date(`${key}-01T12:00:00Z`)));
  const withCompanies = !selected && !!data && data.companies.length > 1;
  // Nella Dashboard ogni riquadro apre il proprio dettaglio; nelle sezioni restano semplici numeri.
  const open = (key: string) => (section ? undefined : () => setDetail(key));
  const tileNodes: Record<string, ReactNode> = data ? {
    spese: <Tile label="Spese" value={euro(totals.total)} note={`${totals.documents} DDT ricevuti`} onOpen={open("spese")} />,
    documenti: <Tile label="Fatture e documenti" value={String(data.documentTotals.count)} note={data.documentTotals.count ? `Totale ${euro(data.documentTotals.total)}` : "Nessuno nel periodo"} onOpen={open("documenti")} />,
    daPagare: <Tile label="Da pagare" value={data.documentTotals.count ? euro(data.documentTotals.residual) : "—"} note="Residuo dei documenti del periodo" onOpen={open("daPagare")} />,
    liste: <Tile label="Liste realizzate" value={countLabel(lists)} note={lists === null ? "In arrivo" : "Liste confermate nel periodo"} onOpen={open("liste")} />,
    inventari: <Tile label="Inventari fatti" value={countLabel(inventories)} note={inventories === null ? "In arrivo" : "Inventari chiusi nel periodo"} onOpen={open("inventari")} />,
    perAzienda: <Tile label="Per azienda" value={String(data.companies.length)} note="Totali di ogni azienda" onOpen={open("perAzienda")} />,
    prodotti: <Tile label="Prodotti più acquistati" value={String(data.topBought.length)} note="Primi per spesa, con prezzi" onOpen={open("prodotti")} />,
    attivita: <Tile label="Chi ha fatto cosa" value="Registro" note="Attività registrate" onOpen={open("attivita")} />,
    movimenti: <Tile label="Movimenti recenti" value={data.recent === null ? "—" : String(data.recent.length)} note={`${data.orders} ordini inviati`} onOpen={open("movimenti")} />,
    venduti: <Tile label="Prodotti più venduti" value={String(data.topSold.length)} note="Primi nel periodo" onOpen={open("venduti")} />,
  } : {};
  const documentsSection = (documents: NonNullable<typeof data>["documents"]) => !data ? null : (
    <section aria-label="Fatture e documenti">
      <h2 className="mb-1.5 text-sm font-semibold">Fatture e documenti</h2>
      <Card><CardContent className="p-0">
        {documents.length === 0 ? <p className="p-3 text-sm text-muted-foreground">Nessun documento nel periodo.</p> : (
          <ul className="divide-y">
            {documents.map((document) => (
              <li key={`${document.companyId}|${document.id}`} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2 p-2 text-xs leading-4 sm:gap-3 sm:p-3 sm:text-sm sm:leading-5">
                <span className="min-w-0">
                  <span className="block break-words font-medium sm:truncate">{documentKind(document)} {document.number ?? ""} · {shortDay(document.date)}</span>
                  <span className="block truncate text-xs text-muted-foreground">{[names.get(document.companyId), document.supplier].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-medium tabular-nums">{euro(document.total)}</span>
                  <span className="block text-xs tabular-nums text-muted-foreground">{document.residual === null ? "—" : document.residual > 0.005 ? `Da pagare ${EURO.format(document.residual)}` : "Pagato"}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent></Card>
      {data.documentTotals.count > data.documents.length ? <p className="mt-1 text-[11px] text-muted-foreground">Letti i {data.documents.length} più recenti su {data.documentTotals.count}. Restringi il periodo per vederli tutti.</p> : null}
      <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Elenco separato dal totale acquisti: la stessa merce non viene contata due volte.</p>
    </section>
  );
  const sectionNodes: Record<string, ReactNode> = data ? {
    grafico: (
          <section aria-label="Andamento degli acquisti">
            <h2 className="mb-1 flex min-w-0 items-center gap-1 text-sm font-semibold"><span className="min-w-0 truncate">Spese nel periodo <span className="font-normal text-muted-foreground">· {series.grain === "giorno" ? "giorno per giorno" : "mese per mese"}</span></span><InfoHint label="Informazioni sul grafico">Importi dei soli DDT ricevuti. Gli ordini non entrano mai nei totali.</InfoHint></h2>
            <Card><CardContent className="p-3">
              {hasSeries && stacked && stackCompanies ? (
                <>
                  <ChartContainer config={stackConfig} className="aspect-auto h-48 w-full">
                    <BarChart data={stacked.points} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} accessibilityLayer>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={6} minTickGap={12} tickFormatter={tick} />
                      <YAxis hide />
                      <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<ChartTooltipContent labelFormatter={(_label, payload) => { const key = (payload?.[0]?.payload as { key?: string } | undefined)?.key; return key ? (stacked.grain === "giorno" ? shortDay(key) : monthLabel(key)) : ""; }} formatter={(value, name) => <span className="font-medium tabular-nums">{stackConfig[String(name)]?.label ?? "Azienda"}: {EURO.format(Number(value))}</span>} />} />
                      {stackCompanies.map((company, index) => <Bar key={company.id} dataKey={`a${index}`} stackId="aziende" fill={`var(--color-a${index})`} maxBarSize={28} radius={index === stackCompanies.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]} />)}
                    </BarChart>
                  </ChartContainer>
                  <ul aria-label="Legenda aziende" className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    {stackCompanies.map((company, index) => <li key={company.id} className="flex min-w-0 items-center gap-1.5"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: companyColor(index) }} aria-hidden="true" /><span className="truncate">{company.name}</span></li>)}
                  </ul>
                </>
              ) : hasSeries ? (
                <ChartContainer config={chartConfig} className="aspect-auto h-48 w-full">
                  <BarChart data={series.points} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} accessibilityLayer>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={6} minTickGap={12} tickFormatter={tick} />
                    <YAxis hide />
                    <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<ChartTooltipContent labelFormatter={(_label, payload) => { const key = (payload?.[0]?.payload as { key?: string } | undefined)?.key; return key ? (series.grain === "giorno" ? shortDay(key) : monthLabel(key)) : ""; }} formatter={(value) => <span className="font-medium tabular-nums">Acquisti: {EURO.format(Number(value))}</span>} />} />
                    <Bar dataKey="total" fill="var(--color-total)" radius={[4, 4, 1, 1]} maxBarSize={28} />
                  </BarChart>
                </ChartContainer>
              ) : <p className="flex h-24 items-center justify-center rounded-lg bg-muted/50 text-sm text-muted-foreground">Nessun documento nel periodo</p>}
            </CardContent></Card>
          </section>
    ),
    perAzienda: (
            <section aria-label="Per azienda">
              <h2 className="mb-1.5 text-sm font-semibold">Per azienda</h2>
              <ul className="space-y-2">
                {orderedCompanies.map((company, index) => {
                  const row = data.byCompany.find((item) => item.companyId === company.id);
                  const share = topTotal > 0 && row?.total ? Math.max(0, Math.min(100, (row.total / topTotal) * 100)) : 0;
                  return (
                    <li key={company.id}>
                      <button type="button" disabled={!openCompany} onClick={() => openCompany?.(company.id)} aria-label={`Apri azienda ${company.name}`} className="w-full cursor-pointer rounded-xl border border-border bg-card p-3 text-left text-sm shadow-xs transition-colors hover:bg-muted/50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                        <span className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: companyColor(index) }} aria-hidden="true" />
                          <span className="truncate font-medium">{company.name}</span>
                          <span className="shrink-0 font-medium tabular-nums">{euro(row?.total ?? null)}</span>
                        </span>
                        <span className="mt-1 block text-xs text-muted-foreground">{row?.documents ?? 0} DDT · {perCompanyCount(data.lists, company.id)} liste · {perCompanyCount(data.inventories, company.id)} inventari</span>
                        <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><span className="block h-full rounded-full" style={{ width: `${share}%`, backgroundColor: companyColor(index) }} /></span>
                        <span className="mt-2 flex items-center gap-1 text-xs font-medium text-primary">Apri azienda<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
    ),
    prodotti: (
          <section aria-label="Prodotti più acquistati">
            <h2 className="mb-1.5 text-sm font-semibold">Prodotti più acquistati e prezzi</h2>
            <Card><CardContent className="p-0"><ProductRows rows={data.topBought} withPrices /></CardContent></Card>
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Primi 10 per spesa. Unità di misura diverse restano su righe separate.</p>
          </section>
    ),
    attivita: (
          <section aria-label="Chi ha fatto cosa">
            <h2 className="mb-1.5 text-sm font-semibold">Chi ha fatto cosa</h2>
            <Card><CardContent className="p-3"><Link to="/riepilogo-aziende" search={{ ...search, ambito: "tutte", sezione: "attivita" }} className="text-sm font-semibold text-primary underline underline-offset-4">Consulta le attività registrate</Link></CardContent></Card>
          </section>
    ),
    movimenti: (
          <section aria-label="Movimenti recenti">
            <h2 className="mb-1.5 text-sm font-semibold">Movimenti recenti</h2>
            <Card><CardContent className="p-0">
              {data.recent === null ? <p className="p-3 text-sm text-muted-foreground">In arrivo</p> : data.recent.length === 0 ? <p className="p-3 text-sm text-muted-foreground">Nessun movimento nel periodo.</p> : (
                <ul className="divide-y">
                  {data.recent.map((movement, index) => (
                    <li key={`${movement.kind}|${movement.companyId}|${movement.number ?? ""}|${movement.date}|${index}`} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2 p-2 text-xs leading-4 sm:gap-3 sm:p-3 sm:text-sm sm:leading-5">
                      <span className="min-w-0">
                        <span className="block break-words font-medium sm:truncate">{MOVEMENT_LABEL[movement.kind]} {movement.number ?? ""} · {shortDay(movement.date)}</span>
                        <span className="block truncate text-xs text-muted-foreground">{[names.get(movement.companyId), movement.supplier].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="shrink-0 text-right font-medium tabular-nums">{movement.kind === "ordine" ? <span className="text-xs font-normal text-muted-foreground">senza importo</span> : euro(movement.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent></Card>
            {section === "movimenti" ? <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Fino a 15 movimenti più recenti del periodo: DDT ricevuti, fatture e ordini inviati. Restringi il periodo per consultare date precedenti.</p> : null}
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Ordini inviati nel periodo: {data.orders}. Gli ordini compaiono solo come numero, mai con importi.</p>
          </section>
    ),
  } : {};
  const tiles = visibleBlocks(layout, "numeri");
  const sectionTiles = section === "spese" ? ["spese", "documenti", "daPagare"] : section === "liste" ? ["liste", "inventari"] : [];
  // Sotto i numeri: il grafico resta aperto, il resto è a blocchi piccoli. Le schede per azienda esistono solo guardando più aziende insieme.
  const sections = visibleBlocks(layout, "sezioni").filter((block) => block.key !== "perAzienda" || withCompanies);
  const smallBlocks = [...sections.filter((block) => block.key !== "grafico").map((block) => block.key), ...(data?.sells ? ["venduti"] : [])];
  const showChart = sections.some((block) => block.key === "grafico");
  const closeDetail = () => {
    setDetail(null);
    if (search.cursore) { const { cursore: _drop, ...rest } = search; onSearch(rest); }
  };
  const detailBody: ReactNode = !detail || !data ? null
    : detail === "spese" || detail === "prodotti" ? sectionNodes["prodotti"]
    : detail === "documenti" ? documentsSection(data.documents)
    : detail === "daPagare" ? documentsSection(data.documents.filter((document) => (document.residual ?? 0) > 0.005))
    : detail === "liste" || detail === "inventari" ? <AdminScopeRecords search={search} onSearch={onSearch} kind="liste" />
    : detail === "attivita" ? <AdminScopeRecords search={search} onSearch={onSearch} kind="attivita" />
    : detail === "venduti" ? <Card><CardContent className="p-0"><ProductRows rows={data.topSold} withPrices={false} /></CardContent></Card>
    : sectionNodes[detail] ?? null;

  return (
    <div className="min-w-0 max-w-full space-y-2.5">
      <div className={section ? "grid grid-cols-2 gap-2 sm:max-w-md" : "grid grid-cols-[minmax(0,1.3fr)_minmax(0,1.15fr)_minmax(0,0.95fr)] gap-1.5 sm:max-w-2xl sm:grid-cols-3 sm:gap-2"}>
        <Select value={selected ?? ALL} onValueChange={(value) => { const { azienda: _drop, ...rest } = search; onSearch(value === ALL ? rest : { ...rest, azienda: value }); }}>
          <SelectTrigger aria-label="Azienda" className="h-9 min-w-0 gap-0.5 px-1.5 text-xs font-medium sm:gap-1 sm:px-3 sm:text-sm [&>span]:min-w-0 [&>span]:truncate"><SelectValue /></SelectTrigger>
          <SelectContent className="border-2 border-primary/35">
            <SelectItem value={ALL}>Tutte le aziende</SelectItem>
            {adminCompanies.map((membership) => <SelectItem key={membership.companyId} value={membership.companyId}>{membership.companyName}</SelectItem>)}
          </SelectContent>
        </Select>
        <PeriodMenu period={period} today={today} onPick={(range) => onSearch({ ...search, dal: range.from, al: range.to })} />
        {!section ? <AdminDashboardCustomize layout={layout} onChange={setLayout} className="h-9 min-w-0 px-1.5 text-xs font-medium sm:px-3 sm:text-sm [&>svg]:hidden sm:[&>svg]:block" /> : null}
      </div>

      {selected && openCompany ? (() => { const name = adminCompanies.find((membership) => membership.companyId === selected)?.companyName ?? "questa azienda"; return (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border-2 border-primary/40 bg-secondary p-2">
          <p className="min-w-0 text-xs font-medium text-foreground">Stai solo guardando i numeri. Per Lista della Spesa, Inventario e Ordini entra nell'azienda.</p>
          <Button type="button" className="h-9 max-w-44 gap-1 px-3 text-xs sm:max-w-xs sm:text-sm" onClick={() => openCompany(selected)}><span className="min-w-0 truncate">Entra in {name}</span><ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Button>
        </div>
      ); })() : null}

      {section !== "attivita" && summary.isLoading ? <p className="text-sm text-muted-foreground">Caricamento del riepilogo…</p> : null}
      {section !== "attivita" && summary.isError ? <p className="text-sm text-destructive">Non riesco a leggere il riepilogo. Riprova tra poco.</p> : null}
      {section === "liste" || section === "attivita" ? <AdminScopeRecords search={search} onSearch={onSearch} kind={section} /> : null}

      {data && section !== "attivita" ? (
        <>
          {section ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{sectionTiles.map((key) => <Fragment key={key}>{tileNodes[key]}</Fragment>)}</div> : tiles.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{tiles.map((block) => <Fragment key={block.key}>{tileNodes[block.key]}</Fragment>)}</div> : null}

          {section === "spese" ? <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 [&>section]:min-w-0">{sectionNodes["grafico"]}{sectionNodes["prodotti"]}</div> : null}
          {section === "movimenti" ? sectionNodes["movimenti"] : null}
          {section === "spese" ? documentsSection(data.documents) : null}

          {!section && showChart ? sectionNodes["grafico"] : null}
          {!section && smallBlocks.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{smallBlocks.map((key) => <Fragment key={key}>{tileNodes[key]}</Fragment>)}</div> : null}
        </>
      ) : null}

      <Dialog open={!!detail && !!data} onOpenChange={(next) => { if (!next) closeDetail(); }}>
        <DialogContent className="flex max-h-[85dvh] w-[calc(100%-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden border-2 border-primary p-0 text-foreground">
          <DialogHeader className="shrink-0 border-b-2 border-primary/40 bg-secondary px-4 py-3 pr-10 text-left">
            <DialogTitle className="text-base font-bold text-foreground">{detail ? DETAIL_TITLE[detail] ?? "Dettaglio" : "Dettaglio"}</DialogTitle>
            <DialogDescription className="text-xs font-medium text-foreground/80">{selectedScope ? selectedScope.company.companyName : "Tutte le aziende"} · {periodLabel(period, today)} · sola lettura</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 text-foreground [&_.divide-y]:divide-primary/30 [&_.text-muted-foreground]:text-foreground/80 [&_h2]:hidden [&_li]:border-primary/30">{detailBody}</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
