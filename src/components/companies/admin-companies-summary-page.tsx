import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { DocumentsFreshness } from "@/components/documents/documents-freshness";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIdentity } from "@/hooks/use-identity";
import {
  bucketSeries, documentKind, monthOptions, monthRange, purchaseTotals, resolvePeriod, romeToday,
  type SummaryProduct, type SummarySearch,
} from "@/lib/admin-companies-summary";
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

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card><CardContent className="p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="truncate text-lg font-semibold tabular-nums">{value}</p>
      {note ? <p className="truncate text-xs text-muted-foreground">{note}</p> : null}
    </CardContent></Card>
  );
}

function ProductRows({ rows, withPrices }: { rows: readonly SummaryProduct[]; withPrices: boolean }) {
  if (!rows.length) return <p className="p-3 text-sm text-muted-foreground">Nessun documento nel periodo.</p>;
  return (
    <ol className="divide-y">
      {rows.map((row, index) => (
        <li key={`${row.code}|${row.unit ?? ""}|${row.supplier ?? ""}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 p-3 text-sm">
          <span className="w-5 text-xs tabular-nums text-muted-foreground">{index + 1}.</span>
          <span className="min-w-0">
            <span className="block truncate font-medium">{row.description ?? row.code}</span>
            <span className="block truncate text-xs text-muted-foreground">{[row.code, row.supplier].filter(Boolean).join(" · ")}</span>
            {withPrices ? <span className="block truncate text-xs text-muted-foreground">Ultimo prezzo {euro(row.lastPrice)} · medio {euro(row.averagePrice)}{row.unit ? ` / ${row.unit}` : ""}</span> : null}
          </span>
          <span className="shrink-0 text-right">
            <span className="block font-medium tabular-nums">{QTY.format(row.quantity)}{row.unit ? ` ${row.unit}` : ""}</span>
            <span className="block text-xs tabular-nums text-muted-foreground">{euro(row.total)}</span>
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
  const period = resolvePeriod(search, today);
  const selected = adminCompanies.find((membership) => membership.companyId === search.azienda)?.companyId;
  const fetchSummary = useServerFn(getAdminCompaniesSummary);
  const summary = useQuery({
    queryKey: ["admin-companies-summary", identity.data?.userId, selected ?? ALL, period.from, period.to],
    enabled: adminCompanies.length > 0,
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
  const tick = (key: string) => (series.grain === "giorno" ? key.slice(8, 10) : MONTH_SHORT.format(new Date(`${key}-01T12:00:00Z`)));

  return (
    <div className="space-y-3">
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

      <DocumentsFreshness companyIds={shownIds} />

      {summary.isLoading ? <p className="text-sm text-muted-foreground">Caricamento del riepilogo…</p> : null}
      {summary.isError ? <p className="text-sm text-destructive">Non riesco a leggere il riepilogo. Riprova tra poco.</p> : null}

      {data ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile label="Totale acquisti" value={euro(totals.total)} note={`${totals.documents} DDT ricevuti`} />
            <Tile label="Fatture e documenti" value={String(data.documentTotals.count)} note={data.documentTotals.count ? `Totale ${euro(data.documentTotals.total)}` : "Nessuno nel periodo"} />
            <Tile label="Da pagare" value={data.documentTotals.count ? euro(data.documentTotals.residual) : "—"} note="Residuo dei documenti del periodo" />
            <Tile label="Ordini inviati" value={String(data.orders)} note="Solo numero, senza importi" />
          </div>

          {!selected && data.companies.length > 1 ? (
            <section aria-label="Per azienda">
              <h2 className="mb-1.5 text-sm font-semibold">Per azienda</h2>
              <Card><CardContent className="divide-y p-0">
                {data.companies.map((company) => {
                  const row = data.byCompany.find((item) => item.companyId === company.id);
                  return (
                    <button key={company.id} type="button" onClick={() => onSearch({ ...search, azienda: company.id })} className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 text-left text-sm hover:bg-muted/50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="min-w-0"><span className="block truncate font-medium">{company.name}</span><span className="block text-xs text-muted-foreground">{row?.documents ?? 0} DDT</span></span>
                      <span className="shrink-0 font-medium tabular-nums">{euro(row?.total ?? null)}</span>
                    </button>
                  );
                })}
              </CardContent></Card>
            </section>
          ) : null}

          <section aria-label="Andamento degli acquisti">
            <h2 className="mb-1.5 text-sm font-semibold">Andamento degli acquisti <span className="font-normal text-muted-foreground">· {series.grain === "giorno" ? "giorno per giorno" : "mese per mese"}</span></h2>
            <Card><CardContent className="p-3">
              {hasSeries ? (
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

          <section aria-label="Prodotti più acquistati">
            <h2 className="mb-1.5 text-sm font-semibold">Prodotti più acquistati e prezzi</h2>
            <Card><CardContent className="p-0"><ProductRows rows={data.topBought} withPrices /></CardContent></Card>
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Primi 10 per spesa. Unità di misura diverse restano su righe separate.</p>
          </section>

          {data.sells ? (
            <section aria-label="Prodotti più venduti">
              <h2 className="mb-1.5 text-sm font-semibold">Prodotti più venduti</h2>
              <Card><CardContent className="p-0"><ProductRows rows={data.topSold} withPrices={false} /></CardContent></Card>
            </section>
          ) : null}

          <section aria-label="Fatture e documenti">
            <h2 className="mb-1.5 text-sm font-semibold">Fatture e documenti</h2>
            <Card><CardContent className="p-0">
              {data.documents.length === 0 ? <p className="p-3 text-sm text-muted-foreground">Nessun documento nel periodo.</p> : (
                <ul className="divide-y">
                  {data.documents.map((document) => (
                    <li key={`${document.companyId}|${document.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-3 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{documentKind(document)} {document.number ?? ""} · {shortDay(document.date)}</span>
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
          </section>
        </>
      ) : null}
    </div>
  );
}
