import { ArrowDownRight, ArrowRight, ArrowUpRight, ChevronDown, CircleDashed, EyeOff, Loader2, TriangleAlert } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import type { TrendPoint } from "./market-demo-data";
import { MIN_COMPANIES, type Comparison } from "./market-rules";

export const number = (value: number) => value.toLocaleString("it-IT");
export const euro = (value: number) => value.toLocaleString("it-IT", { style: "currency", currency: "EUR" });

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** Variazione rispetto al periodo precedente: freccia e numero, senza giudizio (un prezzo che sale non è «bene»). */
export function Delta({ comparison, className }: { comparison: Comparison; className?: string }) {
  const Icon = comparison.direction === "su" ? ArrowUpRight : comparison.direction === "giu" ? ArrowDownRight : ArrowRight;
  const text = comparison.percent === null ? "nessun confronto" : `${comparison.percent > 0 ? "+" : ""}${comparison.percent.toLocaleString("it-IT")}%`;
  return <span className={cn("inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-sm font-semibold tabular-nums text-foreground", className)}><Icon className="h-4 w-4 shrink-0" aria-hidden />{text}</span>;
}

export function Insufficient({ className }: { className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 text-sm text-muted-foreground", className)}><EyeOff className="h-4 w-4 shrink-0" aria-hidden />dati insufficienti</span>;
}

/** Riquadro senza fonte reale: non si inventa nulla. */
export function Unavailable({ className, children = "non ancora disponibile" }: { className?: string; children?: ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 text-sm text-muted-foreground", className)}><CircleDashed className="h-4 w-4 shrink-0" aria-hidden />{children}</span>;
}

/** Stato di una lettura: attesa o errore, sempre con testo. */
export function ReadState({ loading, error }: { loading: boolean; error: boolean }) {
  if (error) return <p role="alert" className="flex items-center gap-2 text-base text-destructive"><TriangleAlert className="h-5 w-5 shrink-0" aria-hidden />Lettura non riuscita. Ricarica la pagina.</p>;
  if (loading) return <p className="flex items-center gap-2 text-base text-muted-foreground"><Loader2 className="h-5 w-5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />Caricamento…</p>;
  return null;
}

export function HiddenNote({ count, what }: { count: number; what: string }) {
  return count > 0 ? <p className="mt-2 flex items-center gap-1 text-sm text-muted-foreground"><EyeOff className="h-4 w-4 shrink-0" aria-hidden />{count} {what} sotto la soglia: dati insufficienti.</p> : null;
}

export function ThresholdNote() {
  return <p className="flex items-start gap-2 text-sm text-muted-foreground"><EyeOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Ogni numero è calcolato su almeno {MIN_COMPANIES} aziende diverse. Sotto questa soglia compare «dati insufficienti» e il numero non viene mostrato.</p>;
}

/** Spiegazione chiusa, che si apre con un tocco. */
export function Explain({ title = "Come si legge", children }: { title?: string; children: ReactNode }) {
  return (
    <details className="group rounded-xl border border-border bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 text-base font-semibold text-foreground [&::-webkit-details-marker]:hidden">
        {title}<ChevronDown className="h-5 w-5 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="space-y-2 px-4 pb-4 text-base leading-6 text-muted-foreground">{children}</div>
    </details>
  );
}

const trendConfig = {
  attuale: { label: "Periodo scelto", color: "var(--chart-2)" },
  precedente: { label: "Periodo precedente", color: "var(--chart-1)" },
} satisfies ChartConfig;

/** I grafici compaiono già disegnati: il movimento è solo l'entrata CSS del riquadro (home-chart-card), mai quello della libreria.
 * «zoom» adatta la scala ai valori (prezzi): senza, la scala parte da zero (conteggi). */
export function TrendChart({ points, className, label, zoom = false }: { points: TrendPoint[]; className?: string; label: string; zoom?: boolean }) {
  return (
    <figure aria-label={label}>
      <ChartContainer config={trendConfig} className={cn("aspect-auto h-56 w-full", className)}>
        <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis width={36} tickLine={false} axisLine={false} allowDecimals domain={zoom ? ["auto", "auto"] : [0, "auto"]} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Line dataKey="precedente" stroke="var(--color-precedente)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
          <Line dataKey="attuale" stroke="var(--color-attuale)" strokeWidth={3} dot={points.length <= 13} isAnimationActive={false} />
        </LineChart>
      </ChartContainer>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2"><span className="h-1 w-6 rounded-full bg-chart-2" aria-hidden />Periodo scelto</span>
        <span className="inline-flex items-center gap-2"><span className="h-1 w-6 rounded-full bg-chart-1" aria-hidden />Periodo precedente</span>
      </figcaption>
    </figure>
  );
}

const rankConfig = {
  attuale: { label: "Periodo scelto", color: "var(--chart-2)" },
  precedente: { label: "Periodo precedente", color: "var(--chart-1)" },
} satisfies ChartConfig;

export type RankRow = { label: string; attuale: number; precedente?: number };

/** Classifica a barre orizzontali; con «precedente» mostra il confronto barra per barra. */
export function RankBars({ rows, label, compact = false }: { rows: RankRow[]; label: string; compact?: boolean }) {
  const compare = rows.some((row) => row.precedente !== undefined);
  const height = Math.max(120, rows.length * (compare ? 52 : 38) + 16);
  return (
    <figure aria-label={label}>
      <ChartContainer config={rankConfig} className="aspect-auto w-full" style={{ height }}>
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }} accessibilityLayer>
          <CartesianGrid horizontal={false} />
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="label" width={compact ? 96 : 128} tickLine={false} axisLine={false} />
          <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<ChartTooltipContent />} />
          <Bar dataKey="attuale" fill="var(--color-attuale)" radius={4} maxBarSize={18} isAnimationActive={false} />
          {compare && <Bar dataKey="precedente" fill="var(--color-precedente)" radius={4} maxBarSize={10} isAnimationActive={false} />}
        </BarChart>
      </ChartContainer>
    </figure>
  );
}
