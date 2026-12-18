import { Fragment, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Eye } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { useOpenCompany } from "@/components/app-shell";

import { AdminDashboardCustomize } from "@/components/companies/admin-dashboard-customize";
import { AdminScopeRecords } from "@/components/companies/admin-scope-records";
import { useAdminDashboardLayout } from "@/components/companies/use-admin-dashboard-layout";
import { DocumentsFreshness } from "@/components/documents/documents-freshness";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIdentity } from "@/hooks/use-identity";
import {
  bucketSeries, bucketSeriesByCompany, countTotal, documentKind, monthOptions, monthRange, purchaseTotals, resolvePeriod, romeToday,
  type SummaryMovement, type SummaryProduct, type SummarySearch,
} from "@/lib/admin-companies-summary";
import { packAdminRows, visibleBlocks } from "@/lib/admin-dashboard-layout";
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
const CUSTOM = "personalizzato";
const chartConfig = { total: { label: "Acquisti", color: "var(--chart-1)" } } satisfies ChartConfig;
const companyColor = scopeCompanyColor;
const SPAN: Record<number, string> = { 2: "lg:col-span-2", 3: "lg:col-span-3", 4: "lg:col-span-4", 5: "lg:col-span-5", 6: "lg:col-span-6" };
const countLabel = (value: number | null) => (value === null ? "—" : String(value));
const MOVEMENT_LABEL: Record<SummaryMovement["kind"], string> = { ddt: "DDT ricevuto", fattura: "Fattura", ordine: "Ordine inviato" };

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card><CardContent className="p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="truncate text-base font-semibold tabular-nums sm:text-lg">{value}</p>
      {note ? <p className="truncate text-xs text-muted-foreground">{note}</p> : null}
    </CardContent></Card>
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

  const months = monthOptions(today);
  const month = months.find((value) => { const range = monthRange(value); return range.from === period.from && range.to === period.to; }) ?? CUSTOM;
  const shownIds = selected ? [selected] : adminCompanies.map((membership) => membership.companyId);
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
  const tileNodes: Record<string, ReactNode> = data ? {
    spese: <Tile label="Spese" value={euro(totals.total)} note={`${totals.documents} DDT ricevuti`} />,
    documenti: <Tile label="Fatture e documenti" value={String(data.documentTotals.count)} note={data.documentTotals.count ? `Totale ${euro(data.documentTotals.total)}` : "Nessuno nel periodo"} />,
    daPagare: <Tile label="Da pagare" value={data.documentTotals.count ? euro(data.documentTotals.residual) : "—"} note="Residuo dei documenti del periodo" />,
    liste: <Tile label="Liste realizzate" value={countLabel(lists)} note={lists === null ? "In arrivo" : "Liste confermate nel periodo"} />,
    inventari: <Tile label="Inventari fatti" value={countLabel(inventories)} note={inventories === null ? "In arrivo" : "Inventari chiusi nel periodo"} />,
  } : {};
  const sectionNodes: Record<string, ReactNode> = data ? {
    grafico: (
          <section aria-label="Andamento degli acquisti">
            <h2 className="mb-1.5 text-sm font-semibold">Spese nel periodo <span className="font-normal text-muted-foreground">· {series.grain === "giorno" ? "giorno per giorno" : "mese per mese"}</span></h2>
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
              <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">Importi dei soli DDT ricevuti. Gli ordini non entrano mai nei totali.</p>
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
  // Le schede per azienda esistono solo guardando più aziende insieme.
  const rows = packAdminRows(visibleBlocks(layout, "sezioni").filter((block) => block.key !== "perAzienda" || withCompanies));

  return (
    <div className="min-w-0 max-w-full space-y-3">
      {adminCompanies.length > 1 ? <p className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 rounded-lg border border-border bg-accent/15 px-3 py-2 text-xs text-foreground"><Eye className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span>{selectedScope ? `Stai guardando solo ${selectedScope.company.companyName}. Per lavorare dentro l'azienda aprila.` : section ? "Solo consultazione: nessuna modifica alle aziende, agli ordini o alle quantità." : "In questo ambito il menu è quello dell'amministratore: niente Acquisti, B2B o Vendite di una sola azienda. Per lavorare dentro un'azienda tocca il suo nome e trovi la struttura di sempre."}</span></p> : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Select value={selected ?? ALL} onValueChange={(value) => { const { azienda: _drop, ...rest } = search; onSearch(value === ALL ? rest : { ...rest, azienda: value }); }}>
          <SelectTrigger aria-label="Azienda" className="col-span-2 sm:col-span-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Tutte le aziende</SelectItem>
            {adminCompanies.map((membership) => <SelectItem key={membership.companyId} value={membership.companyId}>{membership.companyName}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={month} onValueChange={(value) => { if (value !== CUSTOM) { const range = monthRange(value); onSearch({ ...search, dal: range.from, al: range.to }); } }}>
          <SelectTrigger aria-label="Mese" className="col-span-2 capitalize sm:col-span-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            {month === CUSTOM ? <SelectItem value={CUSTOM}>Periodo scelto</SelectItem> : null}
            {months.map((value) => <SelectItem key={value} value={value} className="capitalize">{monthLabel(value)}</SelectItem>)}
          </SelectContent>
        </Select>
        <label className="grid gap-0.5 text-[11px] text-muted-foreground">Dal
          <Input type="date" aria-label="Dal" value={period.from} max={period.to} onChange={(event) => { if (event.target.value) onSearch({ ...search, dal: event.target.value, al: period.to }); }} />
        </label>
        <label className="grid gap-0.5 text-[11px] text-muted-foreground">Al
          <Input type="date" aria-label="Al" value={period.to} min={period.from} onChange={(event) => { if (event.target.value) onSearch({ ...search, dal: period.from, al: event.target.value }); }} />
        </label>
      </div>

      {!section ? <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <DocumentsFreshness companyIds={shownIds} />
        <AdminDashboardCustomize layout={layout} onChange={setLayout} />
      </div> : null}

      {section !== "attivita" && summary.isLoading ? <p className="text-sm text-muted-foreground">Caricamento del riepilogo…</p> : null}
      {section !== "attivita" && summary.isError ? <p className="text-sm text-destructive">Non riesco a leggere il riepilogo. Riprova tra poco.</p> : null}
      {section === "liste" || section === "attivita" ? <AdminScopeRecords search={search} onSearch={onSearch} kind={section} /> : null}

      {data && section !== "attivita" ? (
        <>
          {section ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{sectionTiles.map((key) => <Fragment key={key}>{tileNodes[key]}</Fragment>)}</div> : tiles.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{tiles.map((block) => <Fragment key={block.key}>{tileNodes[block.key]}</Fragment>)}</div> : null}

          {section === "spese" ? <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 [&>section]:min-w-0">{sectionNodes["grafico"]}{sectionNodes["prodotti"]}</div> : !section && rows.length ? <div className="grid min-w-0 gap-3 lg:grid-cols-6 lg:items-start">{rows.map((row) => <div key={row.key} className={`min-w-0 ${SPAN[row.span] ?? "lg:col-span-6"}`}>{sectionNodes[row.key]}</div>)}</div> : null}
          {section === "movimenti" ? sectionNodes["movimenti"] : null}

          {!section && data.sells ? (
            <section aria-label="Prodotti più venduti">
              <h2 className="mb-1.5 text-sm font-semibold">Prodotti più venduti</h2>
              <Card><CardContent className="p-0"><ProductRows rows={data.topSold} withPrices={false} /></CardContent></Card>
            </section>
          ) : null}

          {section === "spese" || !section ? <section aria-label="Fatture e documenti">
            <h2 className="mb-1.5 text-sm font-semibold">Fatture e documenti</h2>
            <Card><CardContent className="p-0">
              {data.documents.length === 0 ? <p className="p-3 text-sm text-muted-foreground">Nessun documento nel periodo.</p> : (
                <ul className="divide-y">
                  {data.documents.map((document) => (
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
            {data.documentTotals.count > data.documents.length ? <p className="mt-1 text-[11px] text-muted-foreground">Mostrati i {data.documents.length} più recenti su {data.documentTotals.count}. Restringi il periodo per vederli tutti.</p> : null}
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Elenco separato dal totale acquisti: la stessa merce non viene contata due volte.</p>
          </section> : null}
        </>
      ) : null}
    </div>
  );
}
