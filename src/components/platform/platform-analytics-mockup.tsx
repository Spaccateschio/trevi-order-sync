import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Filter, Loader2, RotateCcw } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getPlatformAccess } from "@/lib/platform.functions";
import {
  ALL,
  DEFAULT_ANALYTICS_FILTERS,
  DEMO_BUYERS,
  DEMO_DANEA_HEALTH,
  DEMO_DATA_QUALITY,
  DEMO_EMPTY_SEARCHES,
  DEMO_GROWTH,
  DEMO_PRODUCTS,
  DEMO_SELLERS,
  DEMO_USAGE_BUTTONS,
  DEMO_USAGE_COMPANY_TYPES,
  DEMO_USAGE_PAGES,
  DEMO_USAGE_ROLES,
  MIN_SELLERS_FOR_MARKET_PRICE,
  geoLabel,
  summarizeAnalytics,
  type AnalyticsFilters,
  type AnalyticsPeriod,
} from "./platform-analytics-demo-data";

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const euro2 = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const num = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 });

const trendConfig = {
  ordini: { label: "Ordini", color: "var(--chart-2)" },
  telefonici: { label: "Di cui telefonici", color: "var(--chart-1)" },
} satisfies ChartConfig;
const valueConfig = { consegnato: { label: "Consegnato (DDT)", color: "var(--chart-2)" } } satisfies ChartConfig;
const viewsConfig = { views: { label: "Pagine viste", color: "var(--chart-2)" } } satisfies ChartConfig;
const clicksConfig = { clicks: { label: "Clic", color: "var(--chart-1)" } } satisfies ChartConfig;

function Kpi({ title, value, hint }: { title: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="font-display text-2xl font-semibold">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function FewSellersBadge() {
  return (
    <Badge variant="outline" className="gap-1 border-warning text-warning-foreground">
      <AlertTriangle className="h-3 w-3" aria-hidden />
      Meno di {MIN_SELLERS_FOR_MARKET_PRICE} venditori
    </Badge>
  );
}

function FilterSelect({
  label, value, onChange, options,
}: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="min-w-0 space-y-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}

const uniq = (values: string[]) => [...new Set(values)].sort();
const withAll = (label: string, values: { value: string; label: string }[]) => [{ value: ALL, label }, ...values];

export function PlatformAnalyticsMockup() {
  const { data: access, isLoading } = useQuery({
    queryKey: ["platform-access"],
    queryFn: () => getPlatformAccess(),
    retry: false,
  });
  const [filters, setFilters] = useState<AnalyticsFilters>(DEFAULT_ANALYTICS_FILTERS);
  const summary = useMemo(() => summarizeAnalytics(filters), [filters]);
  const set = <K extends keyof AnalyticsFilters>(key: K, value: AnalyticsFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Caricamento" />
      </div>
    );
  }
  if (!access?.isSuper) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Analisi riservate</CardTitle>
          <CardDescription>Questa sezione è disponibile solo per il super amministratore.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const visibleBuyers = DEMO_BUYERS.filter((buyer) => filters.includeTest || !buyer.isTest);
  const usageScale = (filters.period / 30) * (filters.device === "smartphone" ? 0.58 : filters.device === "computer" ? 0.42 : 1);
  const scaled = (value: number) => Math.round(value * usageScale);
  const usagePages = DEMO_USAGE_PAGES.map((page) => ({ ...page, views: scaled(page.views), clicks: scaled(page.clicks) }));
  const usageButtons = DEMO_USAGE_BUTTONS.map((button) => ({ ...button, clicks: scaled(button.clicks) })).sort((a, b) => b.clicks - a.clicks);
  const totals = summary.totals;
  const fewSellersOverall = totals.activeSellers < MIN_SELLERS_FOR_MARKET_PRICE;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-xl font-semibold">Analisi</h1>
            <Badge variant="secondary">Anteprima · dati di esempio</Badge>
            <Badge variant="outline">Sola lettura</Badge>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Come viene usata l’app, cosa si vende, a che prezzo e dove. Riservata al super amministratore.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setFilters(DEFAULT_ANALYTICS_FILTERS)}>
          <RotateCcw aria-hidden />
          Azzera filtri
        </Button>
      </div>

      <div role="note" className="rounded-lg border border-accent/50 bg-accent/10 px-4 py-3 text-sm">
        <span className="font-medium">Tutti i numeri di questa pagina sono inventati.</span>{" "}
        <span className="text-muted-foreground">
          Aziende, prodotti e prezzi sono di fantasia e servono solo a mostrare schede e filtri. Nessun dato reale viene letto o scritto.
        </span>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Filter className="h-4 w-4 text-muted-foreground" aria-hidden />
            Filtri
          </CardTitle>
          <CardDescription>Nazione, regione e provincia si riferiscono alla sede dell’acquirente.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FilterSelect label="Periodo" value={String(filters.period)}
              onChange={(v) => set("period", Number(v) as AnalyticsPeriod)}
              options={[{ value: "7", label: "Ultimi 7 giorni" }, { value: "30", label: "Ultimi 30 giorni" }, { value: "90", label: "Ultimi 90 giorni" }]} />
            <FilterSelect label="Nazione" value={filters.country} onChange={(v) => set("country", v)}
              options={withAll("Tutte le nazioni", uniq(DEMO_BUYERS.map((b) => b.country)).map((c) => ({ value: c, label: c === "IT" ? "Italia" : c })))} />
            <FilterSelect label="Regione" value={filters.region} onChange={(v) => set("region", v)}
              options={withAll("Tutte le regioni", uniq(DEMO_BUYERS.map(geoLabel)).map((r) => ({ value: r, label: r })))} />
            <FilterSelect label="Provincia" value={filters.province} onChange={(v) => set("province", v)}
              options={withAll("Tutte le province", uniq(DEMO_BUYERS.map((b) => b.province || "—")).map((p) => ({ value: p, label: p === "—" ? "Non indicata" : p })))} />
            <FilterSelect label="Categoria prodotto" value={filters.category} onChange={(v) => set("category", v)}
              options={withAll("Tutte le categorie", uniq(DEMO_PRODUCTS.map((p) => p.category)).map((c) => ({ value: c, label: c })))} />
            <FilterSelect label="Venditore" value={filters.seller} onChange={(v) => set("seller", v)}
              options={withAll("Tutti i venditori", DEMO_SELLERS.map((s) => ({ value: s.id, label: s.name })))} />
            <FilterSelect label="Acquirente" value={filters.buyer} onChange={(v) => set("buyer", v)}
              options={withAll("Tutti gli acquirenti", visibleBuyers.map((b) => ({ value: b.id, label: b.name })))} />
            <FilterSelect label="Canale" value={filters.channel} onChange={(v) => set("channel", v as AnalyticsFilters["channel"])}
              options={[{ value: ALL, label: "Tutti i canali" }, { value: "b2b", label: "Ordini dall’app" }, { value: "telefonico", label: "Ordini telefonici" }]} />
            <FilterSelect label="Dispositivo (solo Utilizzo)" value={filters.device} onChange={(v) => set("device", v as AnalyticsFilters["device"])}
              options={[{ value: ALL, label: "Tutti i dispositivi" }, { value: "smartphone", label: "Smartphone" }, { value: "computer", label: "Computer" }]} />
          </div>
          <div className="flex items-center gap-3">
            <Switch id="analisi-includi-prova" checked={filters.includeTest}
              onCheckedChange={(checked) => setFilters((current) => ({ ...current, includeTest: checked, buyer: checked ? current.buyer : ALL }))} />
            <Label htmlFor="analisi-includi-prova" className="text-sm">Includi aziende di prova</Label>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="utilizzo" className="space-y-4">
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="utilizzo">Utilizzo</TabsTrigger>
            <TabsTrigger value="vendite">Vendite</TabsTrigger>
            <TabsTrigger value="prezzi">Prezzi</TabsTrigger>
            <TabsTrigger value="geografia">Geografia</TabsTrigger>
            <TabsTrigger value="salute">Salute</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="utilizzo" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Raccolta anonima: si registrano pagina, pulsante, dispositivo, ruolo e tipo di azienda (compra o vende). Mai l’utente né l’azienda.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi title="Pagine viste" value={num.format(usagePages.reduce((t, p) => t + p.views, 0))} />
            <Kpi title="Clic sui pulsanti" value={num.format(usageButtons.reduce((t, b) => t + b.clicks, 0))} />
            <Kpi title="Pagina più aperta" value={usagePages[0]?.label ?? "—"} />
            <Kpi title="Ricerche senza risultati" value={num.format(scaled(DEMO_EMPTY_SEARCHES.reduce((t, s) => t + s.count, 0)))} hint="Solo il conteggio, mai il testo cercato" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Pagine più visitate">
              <ChartContainer config={viewsConfig} className="h-64 w-full">
                <BarChart data={usagePages} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid horizontal={false} />
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="label" width={120} tickLine={false} axisLine={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="views" fill="var(--color-views)" radius={4} />
                </BarChart>
              </ChartContainer>
            </Section>
            <Section title="Pulsanti più cliccati" description="Ogni pulsante ha un nome fisso, così i numeri restano confrontabili nel tempo.">
              <ChartContainer config={clicksConfig} className="h-64 w-full">
                <BarChart data={usageButtons} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid horizontal={false} />
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="label" width={140} tickLine={false} axisLine={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="clicks" fill="var(--color-clicks)" radius={4} />
                </BarChart>
              </ChartContainer>
            </Section>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Section title="Per ruolo">
              <ul className="space-y-2 text-sm">
                {DEMO_USAGE_ROLES.map((row) => (
                  <li key={row.label} className="flex justify-between gap-3"><span>{row.label}</span><span className="font-medium">{num.format(scaled(row.views))}</span></li>
                ))}
              </ul>
            </Section>
            <Section title="Per tipo di azienda">
              <ul className="space-y-2 text-sm">
                {DEMO_USAGE_COMPANY_TYPES.map((row) => (
                  <li key={row.label} className="flex justify-between gap-3"><span>{row.label}</span><span className="font-medium">{num.format(scaled(row.views))}</span></li>
                ))}
              </ul>
            </Section>
            <Section title="Ricerche senza risultati">
              <ul className="space-y-2 text-sm">
                {DEMO_EMPTY_SEARCHES.map((row) => (
                  <li key={row.page} className="flex justify-between gap-3"><span>{row.page}</span><span className="font-medium">{num.format(scaled(row.count))}</span></li>
                ))}
              </ul>
            </Section>
          </div>
          <Section title="Uso da smartphone per pagina">
            <Table>
              <TableHeader><TableRow><TableHead>Pagina</TableHead><TableHead className="text-right">Viste</TableHead><TableHead className="text-right">Clic</TableHead><TableHead className="text-right">Da smartphone</TableHead></TableRow></TableHeader>
              <TableBody>
                {usagePages.map((page) => (
                  <TableRow key={page.label}>
                    <TableCell>{page.label}</TableCell>
                    <TableCell className="text-right">{num.format(page.views)}</TableCell>
                    <TableCell className="text-right">{num.format(page.clicks)}</TableCell>
                    <TableCell className="text-right">{page.smartphonePct}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Section>
        </TabsContent>

        <TabsContent value="vendite" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi title="Valore consegnato" value={euro.format(totals.delivered)} hint={`Ordinato indicativo: ${euro.format(totals.ordered)}`} />
            <Kpi title="Ordini" value={num.format(totals.orders)} hint={`${totals.cancelled} annullati (${totals.cancelledPct}%)`} />
            <Kpi title="Valore medio ordine" value={euro2.format(totals.avgOrder)} hint="Sul consegnato" />
            <Kpi title="Ordini telefonici" value={`${totals.phonePct}%`} hint="Quota sul totale" />
            <Kpi title="Ricevuti in magazzino al giorno" value={num.format(totals.receivedPerDay)} hint="Obiettivo dell’app" />
            <Kpi title="Da invio a «visto»" value={totals.avgSeenMinutes === null ? "—" : `${Math.round(totals.avgSeenMinutes)} min`} hint="Esclusi i telefonici" />
            <Kpi title="Da invio a consegna" value={totals.avgDeliveryHours === null ? "—" : `${Math.round(totals.avgDeliveryHours)} ore`} />
            <Kpi title="Consegne puntuali" value={`${totals.onTimePct}%`} hint="Rispetto alla data richiesta" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Ordini nel tempo">
              <ChartContainer config={trendConfig} className="h-56 w-full">
                <LineChart data={summary.trend} margin={{ left: 0, right: 12 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis width={28} tickLine={false} axisLine={false} allowDecimals={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Line dataKey="ordini" stroke="var(--color-ordini)" strokeWidth={2} dot={false} />
                  <Line dataKey="telefonici" stroke="var(--color-telefonici)" strokeWidth={2} dot={false} />
                </LineChart>
              </ChartContainer>
            </Section>
            <Section title="Valore consegnato nel tempo">
              <ChartContainer config={valueConfig} className="h-56 w-full">
                <BarChart data={summary.trend} margin={{ left: 0, right: 12 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis width={44} tickLine={false} axisLine={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="consegnato" fill="var(--color-consegnato)" radius={3} />
                </BarChart>
              </ChartContainer>
            </Section>
          </div>
          <Section title="Prodotti più venduti" description="Le quantità restano nella loro unità di misura: kg, pezzi e casse non si sommano mai.">
            <div className="mb-3 flex flex-wrap gap-2">
              {summary.qtyByUm.map((row) => (
                <Badge key={row.um} variant="secondary">{num.format(row.qty)} {row.um}</Badge>
              ))}
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Prodotto</TableHead><TableHead>Categoria</TableHead><TableHead className="text-right">Quantità</TableHead><TableHead className="text-right">Consegnato</TableHead><TableHead className="text-right">Ordinato (indicativo)</TableHead></TableRow></TableHeader>
              <TableBody>
                {summary.productRows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell>{row.category}</TableCell>
                    <TableCell className="text-right">{num.format(row.qty)} {row.um}</TableCell>
                    <TableCell className="text-right">{euro.format(row.delivered)}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{euro.format(row.ordered)}</TableCell>
                  </TableRow>
                ))}
                {!summary.productRows.length && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Nessun ordine con questi filtri.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </Section>
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Venditori top">
              <Table>
                <TableHeader><TableRow><TableHead>Venditore</TableHead><TableHead className="text-right">Consegnato</TableHead><TableHead className="text-right">Ordini</TableHead><TableHead className="text-right">Clienti attivi</TableHead><TableHead className="text-right">Telefonici</TableHead></TableRow></TableHeader>
                <TableBody>
                  {summary.sellerRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell><span className="font-medium">{row.name}</span><span className="block text-xs text-muted-foreground">{row.area}</span></TableCell>
                      <TableCell className="text-right">{euro.format(row.delivered)}</TableCell>
                      <TableCell className="text-right">{row.orders}</TableCell>
                      <TableCell className="text-right">{row.activeBuyers}</TableCell>
                      <TableCell className="text-right">{row.phonePct}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Section>
            <Section title="Acquirenti top">
              <Table>
                <TableHeader><TableRow><TableHead>Acquirente</TableHead><TableHead className="text-right">Spesa</TableHead><TableHead className="text-right">Ordini</TableHead><TableHead className="text-right">Ogni</TableHead><TableHead className="text-right">Fornitori</TableHead></TableRow></TableHeader>
                <TableBody>
                  {summary.buyerRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell><span className="font-medium">{row.name}</span><span className="block text-xs text-muted-foreground">{row.area}</span></TableCell>
                      <TableCell className="text-right">{euro.format(row.delivered)}</TableCell>
                      <TableCell className="text-right">{row.orders}</TableCell>
                      <TableCell className="text-right">{num.format(row.daysBetween)} g</TableCell>
                      <TableCell className="text-right">{row.sellersUsed}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Section>
          </div>
          <Section title="Prodotti in catalogo mai ordinati" description="Pubblicati dai venditori ma senza ordini nel periodo.">
            {summary.neverOrdered.length ? (
              <ul className="space-y-2 text-sm">
                {summary.neverOrdered.map((row) => (
                  <li key={row.id} className="flex justify-between gap-3"><span>{row.name} <span className="text-muted-foreground">· {row.category}</span></span><span className="text-muted-foreground">{row.sellers} {row.sellers === 1 ? "venditore" : "venditori"}</span></li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Tutti i prodotti in catalogo sono stati ordinati.</p>}
          </Section>
        </TabsContent>

        <TabsContent value="prezzi" className="space-y-4">
          {fewSellersOverall && (
            <div role="alert" className="flex gap-2 rounded-lg border border-warning bg-warning/10 px-4 py-3 text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>Con questi filtri i venditori sono meno di {MIN_SELLERS_FOR_MARKET_PRICE}: i prezzi mostrati non sono una media di mercato ma il listino di pochi venditori.</span>
            </div>
          )}
          <Section title="Prezzo medio per prodotto" description="Medio ponderato sulle quantità, per unità di misura di prezzo. I prezzi dei singoli venditori non vengono mai mostrati.">
            <Table>
              <TableHeader><TableRow><TableHead>Prodotto</TableHead><TableHead className="text-right">Medio</TableHead><TableHead className="text-right">Minimo</TableHead><TableHead className="text-right">Massimo</TableHead><TableHead className="text-right">Scarto</TableHead><TableHead className="text-right">Venditori</TableHead></TableRow></TableHeader>
              <TableBody>
                {summary.productRows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell><span className="font-medium">{row.name}</span><span className="block text-xs text-muted-foreground">al {row.um}</span></TableCell>
                    <TableCell className="text-right font-medium">{euro2.format(row.avgPrice)}</TableCell>
                    <TableCell className="text-right">{euro2.format(row.minPrice)}</TableCell>
                    <TableCell className="text-right">{euro2.format(row.maxPrice)}</TableCell>
                    <TableCell className="text-right">{row.spreadPct}%</TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-col items-end gap-1">
                        <span>{row.sellerCount}</span>
                        {row.fewSellers && <FewSellersBadge />}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {!summary.productRows.length && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Nessun prezzo con questi filtri.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </Section>
        </TabsContent>

        <TabsContent value="geografia" className="space-y-4">
          <Section title="Per regione dell’acquirente" description="Le aziende senza provincia riconosciuta e quelle estere restano visibili in un gruppo proprio.">
            <Table>
              <TableHeader><TableRow><TableHead>Area</TableHead><TableHead className="text-right">Acquirenti attivi</TableHead><TableHead className="text-right">Ordini</TableHead><TableHead className="text-right">Consegnato</TableHead></TableRow></TableHeader>
              <TableBody>
                {summary.geoRows.map((row) => (
                  <TableRow key={row.area}>
                    <TableCell>
                      <span className="font-medium">{row.area}</span>
                      {row.fewBuyers && <span className="block text-xs text-muted-foreground">Meno di 3 aziende: il dato può identificarle</span>}
                    </TableCell>
                    <TableCell className="text-right">{row.buyers}</TableCell>
                    <TableCell className="text-right">{row.orders}</TableCell>
                    <TableCell className="text-right">{euro.format(row.delivered)}</TableCell>
                  </TableRow>
                ))}
                {!summary.geoRows.length && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">Nessun ordine con questi filtri.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </Section>
        </TabsContent>

        <TabsContent value="salute" className="space-y-4">
          <Section title="Sincronizzazione Danea per venditore">
            <Table>
              <TableHeader><TableRow><TableHead>Venditore</TableHead><TableHead>Ultimo invio</TableHead><TableHead>Ultimo con prodotti</TableHead><TableHead className="text-right">Errori</TableHead><TableHead className="text-right">Accessi falliti</TableHead><TableHead>Stato</TableHead></TableRow></TableHeader>
              <TableBody>
                {DEMO_DANEA_HEALTH.map((row) => (
                  <TableRow key={row.seller}>
                    <TableCell className="font-medium">{row.seller}</TableCell>
                    <TableCell>{row.lastSync}</TableCell>
                    <TableCell>{row.lastWithProducts}</TableCell>
                    <TableCell className="text-right">{row.errors}</TableCell>
                    <TableCell className="text-right">{row.authFailures}</TableCell>
                    <TableCell>
                      <Badge variant={row.state === "ok" ? "secondary" : row.state === "errore" ? "destructive" : "outline"}>{row.state}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Section>
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Qualità dei dati e ordini da seguire">
              <ul className="space-y-3 text-sm">
                {DEMO_DATA_QUALITY.map((row) => (
                  <li key={row.label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                    <span className="min-w-0">{row.label}<span className="block text-xs text-muted-foreground">{row.hint}</span></span>
                    <span className="font-display text-lg font-semibold">{row.value}</span>
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Crescita nel periodo">
              <ul className="space-y-3 text-sm">
                {DEMO_GROWTH.map((row) => (
                  <li key={row.label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                    <span className="min-w-0">{row.label}</span>
                    <span className="font-display text-lg font-semibold">{row.value}</span>
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
