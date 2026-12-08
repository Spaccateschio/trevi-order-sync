import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, BadgeCheck, CircleAlert, ClipboardList, Euro, Maximize2, PackageCheck, RefreshCw, Star, TrendingUp, Truck, type LucideIcon } from "lucide-react";
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { getHomeSummary } from "@/lib/home-summary.functions";
import type { HomeSummary } from "@/lib/home-summary";
import { cn } from "@/lib/utils";

const EURO = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const QTY = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 });
const WEEKDAY = new Intl.DateTimeFormat("it-IT", { weekday: "short", timeZone: "UTC" });
const DAY_LONG = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

const dayDate = (day: string) => new Date(`${day}T12:00:00Z`);
const weekday = (day: string) => WEEKDAY.format(dayDate(day)).replace(".", "");
const dayLong = (day: string) => DAY_LONG.format(dayDate(day));
export const homeNumber = (value: number | null | undefined) => (typeof value === "number" ? String(value) : "—");

/** Riepilogo della Home: una sola lettura, aggiornata ogni minuto; in errore la Home mostra «—». */
export function useHomeSummary(companyId: string | undefined, enabled: boolean) {
  const read = useServerFn(getHomeSummary);
  return useQuery({
    queryKey: ["home-summary", companyId],
    enabled: enabled && Boolean(companyId),
    retry: false,
    staleTime: 30_000,
    refetchInterval: 60_000,
    queryFn: () => read({ data: { companyId: companyId ?? "" } }),
  });
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

function Heading({ id, title, action }: { id: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 id={id} className="flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight sm:text-lg">
        <span className="h-4 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
        <span className="truncate">{title}</span>
      </h2>
      {action}
    </div>
  );
}

function Stat({ label, value, icon: Icon, tone, chip, delay }: { label: string; value: string; icon: LucideIcon; tone: string; chip: string; delay: number }) {
  return (
    <div className={cn("flex min-w-0 flex-col items-center rounded-xl border px-1.5 py-2 text-center shadow-sm", tone)}>
      <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", chip)}>
        <Icon className="home-icon-animated h-4 w-4" style={{ animationDelay: `${delay}ms` }} aria-hidden="true" />
      </span>
      <span className="mt-1 w-full truncate text-[10px] font-medium leading-3 text-muted-foreground sm:text-xs">{label}</span>
      <span className="w-full truncate font-display text-lg font-bold leading-6 tabular-nums">{value}</span>
    </div>
  );
}

/** Riquadri di chi vende: situazione ordini, attenzione, vendite di oggi e grafici. Solo lettura. */
export function HomeSellerInsights({ summary, loading }: { summary: HomeSummary | undefined; loading: boolean }) {
  const reducedMotion = useReducedMotion();
  const today = summary?.deliveries?.[summary.deliveries.length - 1] ?? null;
  const best = summary?.topProducts?.[0] ?? null;
  const pending = loading && !summary;

  return (
    <>
      <section aria-labelledby="home-orders">
        <Heading
          id="home-orders"
          title="Situazione ordini"
          action={<Link to="/vendite" className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">Vendite<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>}
        />
        <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-3">
          <Stat label="Da preparare" value={pending ? "…" : homeNumber(summary?.toPrepare)} icon={ClipboardList} tone="border-stage-working/40 bg-stage-working/15" chip="bg-stage-working text-background" delay={0} />
          <Stat label="In lavorazione" value={pending ? "…" : homeNumber(summary?.inProgress)} icon={RefreshCw} tone="border-accent/50 bg-accent/20" chip="bg-accent text-accent-foreground" delay={160} />
          <Stat label="Consegnati oggi" value={pending ? "…" : homeNumber(today?.count)} icon={PackageCheck} tone="border-stage-ready/40 bg-stage-ready/15" chip="bg-stage-ready text-background" delay={320} />
        </div>
      </section>

      {summary?.issues.length ? (
        <section aria-labelledby="home-attention" className="rounded-xl border border-destructive/30 bg-destructive/10 p-2 shadow-sm sm:p-3">
          <h2 id="home-attention" className="flex items-center gap-1.5 text-sm font-semibold text-destructive">
            <CircleAlert className="home-icon-animated h-4 w-4" aria-hidden="true" />
            Attenzione
          </h2>
          <ul className="mt-1.5 divide-y divide-destructive/15 overflow-hidden rounded-lg bg-card/90">
            {summary.issues.map((issue) => (
              <li key={issue.orderId}>
                <Link
                  to="/vendite/ordini-clienti"
                  search={{ ordine: issue.orderId }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-2.5 py-2 text-sm hover:bg-destructive/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{issue.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{issue.docNumber ? `DDT ${issue.docNumber}` : "DDT non collegato"}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="home-sales">
        <Heading id="home-sales" title="Vendite di oggi" />
        <div className="mt-2 rounded-2xl border border-border/60 bg-card p-3 shadow-sm">
          {pending ? (
            <p className="py-2 text-center text-sm text-muted-foreground">Carico i dati…</p>
          ) : !summary?.deliveries ? (
            <p className="py-2 text-center text-sm text-muted-foreground">—</p>
          ) : !today?.count ? (
            <p className="flex items-center justify-center gap-2 py-2 text-sm text-muted-foreground"><Truck className="h-4 w-4" aria-hidden="true" />Nessuna consegna ancora</p>
          ) : (
            <dl className={cn("grid gap-2", summary.isAdmin ? "grid-cols-2" : "grid-cols-1")}>
              <SalesFact icon={Truck} label="Consegne fatte" value={String(today.count)} />
              {summary.isAdmin ? <SalesFact icon={Euro} label="Importo senza IVA" value={typeof today.amount === "number" ? EURO.format(today.amount) : "—"} /> : null}
              <div className={cn("flex min-w-0 items-center gap-2 rounded-lg bg-accent/15 px-2.5 py-2", summary.isAdmin ? "col-span-2" : "")}>
                <Star className="home-icon-animated h-4 w-4 shrink-0 text-accent-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-[11px] font-medium text-muted-foreground">Prodotto più venduto</dt>
                  <dd className="truncate text-sm font-semibold">{best ? `${best.description} · ${QTY.format(best.quantity)} ${best.unit}`.trim() : "Nessun dato ancora"}</dd>
                </div>
              </div>
            </dl>
          )}
        </div>
      </section>

      <section aria-labelledby="home-charts">
        <Heading id="home-charts" title="Andamento" />
        <div className="mt-2 grid gap-2 sm:grid-cols-2 sm:gap-3">
          {summary?.isAdmin ? (
            <ChartCard title="Importi venduti" subtitle="Ultimi 7 giorni, senza IVA" icon={Euro} details={<DayDetails rows={(summary?.deliveries ?? []).map((d) => ({ label: dayLong(d.day), value: typeof d.amount === "number" ? EURO.format(d.amount) : "—" }))} valueLabel="Importo senza IVA" />} empty={pending ? "Carico i dati…" : !summary.deliveries?.some((d) => (d.amount ?? 0) !== 0) ? "Nessun dato ancora" : null}>
              <DayBars data={(summary.deliveries ?? []).map((d) => ({ day: d.day, value: d.amount ?? 0 }))} label="Importo" color="var(--chart-1)" format={(v) => EURO.format(v)} animate={!reducedMotion} />
            </ChartCard>
          ) : null}
          <ChartCard title="Consegne fatte" subtitle="Ultimi 7 giorni" icon={Truck} details={<DayDetails rows={(summary?.deliveries ?? []).map((d) => ({ label: dayLong(d.day), value: String(d.count) }))} valueLabel="Consegne" />} empty={pending ? "Carico i dati…" : !summary?.deliveries?.some((d) => d.count > 0) ? "Nessun dato ancora" : null}>
            <DayBars data={(summary?.deliveries ?? []).map((d) => ({ day: d.day, value: d.count }))} label="Consegne" color="var(--chart-4)" format={(v) => String(v)} animate={!reducedMotion} integers />
          </ChartCard>
          <ChartCard title="Prodotto più venduto" subtitle="Primi 5 di oggi per quantità" icon={TrendingUp} details={<DayDetails rows={(summary?.topProducts ?? []).map((d) => ({ label: d.description, value: `${QTY.format(d.quantity)} ${d.unit}`.trim() }))} valueLabel="Quantità" />} empty={pending ? "Carico i dati…" : !summary?.topProducts?.length ? "Nessun dato ancora" : null}>
            <TopBars data={summary?.topProducts ?? []} animate={!reducedMotion} />
          </ChartCard>
          <ChartCard title="Liste preparate" subtitle="Ordini pronti, ultimi 7 giorni" icon={BadgeCheck} details={<DayDetails rows={(summary?.readyOrders ?? []).map((d) => ({ label: dayLong(d.day), value: String(d.count) }))} valueLabel="Ordini pronti" />} empty={pending ? "Carico i dati…" : !summary?.readyOrders?.some((d) => d.count > 0) ? "Nessun dato ancora" : null}>
            <DayBars data={(summary?.readyOrders ?? []).map((d) => ({ day: d.day, value: d.count }))} label="Ordini pronti" color="var(--chart-3)" format={(v) => String(v)} animate={!reducedMotion} integers />
          </ChartCard>
        </div>
      </section>
    </>
  );
}

function SalesFact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-lg bg-muted/60 px-2.5 py-2">
      <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="truncate text-[11px] font-medium text-muted-foreground">{label}</dt>
        <dd className="truncate font-display text-base font-bold tabular-nums">{value}</dd>
      </div>
    </div>
  );
}

function ChartCard({ title, subtitle, icon: Icon, empty, children, details }: { title: string; subtitle: string; icon: LucideIcon; empty: string | null; children: React.ReactNode; details: React.ReactNode }) {
  return (
    <Dialog>
      <article className="home-chart-card relative min-w-0 rounded-2xl border border-border/60 bg-card p-3 shadow-sm">
        <header className="flex items-center gap-2 pr-6">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sidebar text-sidebar-primary"><Icon className="h-4 w-4" aria-hidden="true" /></span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold leading-tight">{title}</h3>
            <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>
          </div>
        </header>
        <div className="mt-2 h-40">
          {empty ? <p className="flex h-full items-center justify-center rounded-xl bg-muted/50 text-sm text-muted-foreground">{empty}</p> : children}
        </div>
        <DialogTrigger asChild>
          <Button variant="ghost" className="absolute inset-0 z-10 h-full w-full items-start justify-end rounded-2xl p-3 text-muted-foreground hover:bg-primary/5" aria-label={`Dettagli: ${title}`} title={`Dettagli: ${title}`}>
            <Maximize2 aria-hidden="true" />
          </Button>
        </DialogTrigger>
      </article>
      <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl gap-3 overflow-y-auto overscroll-contain rounded-xl p-4 motion-reduce:animate-none" style={{ touchAction: "pan-y" }}>
        <DialogHeader className="pr-7 text-left">
          <DialogTitle className="flex items-center gap-2"><Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />{title}</DialogTitle>
          <DialogDescription>{subtitle}</DialogDescription>
        </DialogHeader>
        {empty ? <p className="py-8 text-center text-sm text-muted-foreground">{empty}</p> : <>
          <div className="h-56 min-w-0 sm:h-72">{children}</div>
          {details}
        </>}
      </DialogContent>
    </Dialog>
  );
}

function DayDetails({ rows, valueLabel }: { rows: { label: string; value: string }[]; valueLabel: string }) {
  return (
    <dl className="min-w-0 divide-y divide-border rounded-lg border border-border bg-muted/30 px-3">
      {rows.map((row, index) => (
        <div key={`${row.label}-${index}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm">
          <dt className="min-w-0 break-words first-letter:uppercase">{row.label}</dt>
          <dd className="text-right font-semibold tabular-nums"><span className="sr-only">{valueLabel}: </span>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function DayBars({ data, label, color, format, animate, integers }: { data: { day: string; value: number }[]; label: string; color: string; format: (value: number) => string; animate: boolean; integers?: boolean }) {
  const config = { value: { label, color } } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="aspect-auto h-full w-full">
      <BarChart data={data} margin={{ top: 16, right: 4, bottom: 0, left: 4 }} accessibilityLayer>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={6} interval={0} tickFormatter={weekday} />
        <YAxis hide allowDecimals={!integers} />
        <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<ChartTooltipContent labelFormatter={(value) => dayLong(String(value))} formatter={(value) => <span className="font-medium tabular-nums">{label}: {format(Number(value))}</span>} />} />
        <Bar dataKey="value" fill="var(--color-value)" radius={[6, 6, 2, 2]} maxBarSize={32} isAnimationActive={animate} animationDuration={500}>
          {integers ? <LabelList dataKey="value" position="top" className="fill-foreground text-[10px]" formatter={(v: number) => (v ? String(v) : "")} /> : null}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

function TopBars({ data, animate }: { data: { description: string; unit: string; quantity: number }[]; animate: boolean }) {
  const config = { quantity: { label: "Quantità", color: "var(--chart-2)" } } satisfies ChartConfig;
  const rows = data.map((d) => ({ ...d, name: `${d.description}|${d.unit}`, text: `${QTY.format(d.quantity)} ${d.unit}`.trim() }));
  const short = (value: string) => {
    const name = value.split("|")[0] ?? "";
    return name.length > 16 ? `${name.slice(0, 15)}…` : name;
  };
  return (
    <ChartContainer config={config} className="aspect-auto h-full w-full">
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 56, bottom: 0, left: 0 }} accessibilityLayer>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" width={108} tickLine={false} axisLine={false} tickFormatter={short} interval={0} />
        <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<ChartTooltipContent hideLabel formatter={(_value, _name, item) => <span className="font-medium">{(item.payload as { description: string }).description}: {(item.payload as { text: string }).text}</span>} />} />
        <Bar dataKey="quantity" fill="var(--color-quantity)" radius={[2, 6, 6, 2]} maxBarSize={18} isAnimationActive={animate} animationDuration={500}>
          <LabelList
            dataKey="text"
            content={({ x, y, width, height, value }) => (
              <text x={Number(x) + Number(width) + 6} y={Number(y) + Number(height) / 2} dominantBaseline="central" className="fill-foreground text-[10px] tabular-nums">{String(value ?? "")}</text>
            )}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
