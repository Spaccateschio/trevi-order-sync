import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CircleAlert,
  ClipboardList,
  FileText,
  PackageCheck,
  Receipt,
  RefreshCw,
  Star,
  Truck,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

type Stat = { label: string; value: string; icon: LucideIcon; tone: string; chip: string };

const STATS: Stat[] = [
  { label: "Da preparare", value: "5", icon: ClipboardList, tone: "border-stage-working/40 bg-stage-working/15", chip: "bg-stage-working text-background" },
  { label: "In lavorazione", value: "1", icon: RefreshCw, tone: "border-accent/50 bg-accent/20", chip: "bg-accent text-accent-foreground" },
  { label: "Pronti", value: "18", icon: BadgeCheck, tone: "border-stage-ready/40 bg-stage-ready/15", chip: "bg-stage-ready text-background" },
  { label: "Consegne oggi", value: "42", icon: Truck, tone: "border-stage-working/40 bg-stage-working/15", chip: "bg-stage-working text-background" },
  { label: "Consegnati", value: "31", icon: PackageCheck, tone: "border-stage-ready/40 bg-stage-ready/15", chip: "bg-stage-ready text-background" },
  { label: "Incassato oggi", value: "3.480 €", icon: Wallet, tone: "border-accent/50 bg-accent/20", chip: "bg-accent text-accent-foreground" },
  { label: "Fatturato oggi", value: "6.215 €", icon: Receipt, tone: "border-stage-working/40 bg-stage-working/15", chip: "bg-stage-working text-background" },
  { label: "Più venduto", value: "Articolo demo", icon: Star, tone: "border-accent/50 bg-accent/20", chip: "bg-accent text-accent-foreground" },
];

const ALERTS = [
  { title: "1 ordine da controllare", icon: ClipboardList },
  { title: "1 DDT da abbinare", icon: FileText },
];

/** Proposta visiva del riepilogo del giorno: numeri finti, nessuna lettura reale. */
export function HomeDaySummaryMockup() {
  return (
    <section className="mx-auto mb-6 w-full max-w-5xl space-y-2" aria-labelledby="home-day-summary-title">
      <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground">
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning-foreground" aria-hidden="true" />
        <p><span className="font-semibold">Nuova proposta: riepilogo del giorno.</span> Numeri finti, da collegare ai dati veri solo dopo la tua approvazione.</p>
      </div>

      <div className="space-y-2 rounded-2xl bg-linear-to-b from-accent/25 via-stage-working/10 to-stage-ready/15 p-2 sm:space-y-3 sm:p-4">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-sidebar px-3 py-2.5 text-sidebar-foreground shadow-md">
          <div className="min-w-0">
            <h2 id="home-day-summary-title" className="truncate text-base font-semibold tracking-tight">Bentornato, Andrea</h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-sidebar-primary">
              <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Venerdì 4 dicembre
            </p>
          </div>
          <span className="rounded-full bg-sidebar-primary px-2 py-0.5 text-[10px] font-semibold text-sidebar-primary-foreground">Oggi</span>
        </div>

        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {STATS.map((stat, index) => (
            <div key={stat.label} className={cn("flex min-w-0 flex-col items-center rounded-lg border px-1 py-1.5 text-center shadow-sm", stat.tone)}>
              <span className={cn("flex h-6 w-6 items-center justify-center rounded-md sm:h-8 sm:w-8", stat.chip)}>
                <stat.icon className="home-icon-animated h-3.5 w-3.5 sm:h-4 sm:w-4" style={{ animationDelay: `${index * 140}ms` }} aria-hidden="true" />
              </span>
              <span className="mt-1 w-full truncate text-[9px] font-medium leading-3 text-muted-foreground sm:text-xs">{stat.label}</span>
              <span className="w-full truncate font-display text-sm font-bold leading-5 sm:text-lg">{stat.value}</span>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-destructive">
            <CircleAlert className="home-icon-animated h-4 w-4" aria-hidden="true" />
            Attenzione
          </h3>
          <ul className="mt-1.5 divide-y divide-destructive/15 rounded-lg bg-card/80">
            {ALERTS.map((alert) => (
              <li key={alert.title} className="flex items-center gap-2 px-2 py-1.5 text-xs font-medium">
                <alert.icon className="h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{alert.title}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
