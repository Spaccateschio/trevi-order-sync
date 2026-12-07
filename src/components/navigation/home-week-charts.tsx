import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { parseHomeWeekCharts, WEEK_CHARTS, weekChartBars, weekChartEmpty, type HomeWeekChartKind } from "@/lib/home-week-charts";

const EURO = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const WEEKDAY = new Intl.DateTimeFormat("it-IT", { weekday: "short", timeZone: "UTC" });
const DAY_LONG = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const dayDate = (day: string) => new Date(`${day}T12:00:00Z`);
const COLORS: Record<HomeWeekChartKind, string> = { sales: "var(--chart-1)", deliveries: "var(--chart-4)" };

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

/** Grafico a barre degli ultimi 7 giorni, in sola lettura. Una sola lettura per entrambi i grafici; segnaposto grigio mentre carica, mai barre a zero. */
export function HomeWeekChart({ memberId, kind }: { memberId: string; kind: HomeWeekChartKind }) {
  const reducedMotion = useReducedMotion();
  const { data, isPending, isError } = useQuery({
    queryKey: ["home-week-charts", memberId],
    queryFn: async () => {
      const { data: raw, error } = await supabase.rpc("home_week_charts", { _member_id: memberId });
      if (error) throw new Error(error.message);
      return parseHomeWeekCharts(raw);
    },
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
  const meta = WEEK_CHARTS[kind];
  const bars = weekChartBars(data ?? null, kind);
  const format = (value: number) => (kind === "sales" ? EURO.format(value) : String(value));
  const config = { value: { label: meta.label, color: COLORS[kind] } } satisfies ChartConfig;

  return (
    <article className="home-chart-card min-w-0 rounded-xl border border-border/70 bg-card p-3">
      <p className="text-xs font-medium text-foreground/75">{meta.subtitle}</p>
      <div className="mt-1.5 h-36">
        {isPending ? (
          <Skeleton className="h-full w-full rounded-lg" aria-label="Carico il grafico" />
        ) : isError || !bars ? (
          <p className="flex h-full items-center justify-center rounded-lg bg-muted/50 text-sm text-foreground/75">Dato non disponibile</p>
        ) : weekChartEmpty(bars) ? (
          <p className="flex h-full items-center justify-center rounded-lg bg-muted/50 text-sm text-foreground/75">Nessun dato ancora</p>
        ) : (
          <ChartContainer config={config} className="aspect-auto h-full w-full">
            <BarChart data={bars} margin={{ top: 16, right: 4, bottom: 0, left: 4 }} accessibilityLayer>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={6} interval={0} tickFormatter={(day: string) => WEEKDAY.format(dayDate(day)).replace(".", "")} />
              <YAxis hide allowDecimals={kind === "sales"} />
              <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<ChartTooltipContent labelFormatter={(_label, payload) => { const day = (payload?.[0]?.payload as { day?: string } | undefined)?.day; return day ? DAY_LONG.format(dayDate(day)) : ""; }} formatter={(value) => <span className="font-medium tabular-nums">{meta.label}: {format(Number(value))}</span>} />} />
              <Bar dataKey="value" fill="var(--color-value)" radius={[6, 6, 2, 2]} maxBarSize={32} isAnimationActive={!reducedMotion} animationDuration={400}>
                {kind === "deliveries" ? <LabelList dataKey="value" position="top" className="fill-foreground text-[10px]" formatter={(value: number) => (value ? String(value) : "")} /> : null}
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </div>
      <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">{meta.note}</p>
    </article>
  );
}
