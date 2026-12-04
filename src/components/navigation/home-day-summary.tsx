import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BadgeCheck, CircleAlert, ClipboardList, FileText, PackageCheck, Receipt, RefreshCw, Star, Truck, Wallet, type LucideIcon } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { formatHomeEuro, homeAlerts, parseHomeDaySummary, type HomeAlert } from "@/lib/home-day-summary";
import { cn } from "@/lib/utils";

const TONES = {
  working: { tone: "border-stage-working/40 bg-stage-working/15", chip: "bg-stage-working text-background" },
  accent: { tone: "border-accent/50 bg-accent/20", chip: "bg-accent text-accent-foreground" },
  ready: { tone: "border-stage-ready/40 bg-stage-ready/15", chip: "bg-stage-ready text-background" },
} as const;

const ALERT_ICONS: Record<HomeAlert["key"], LucideIcon> = { pendingDdt: FileText, changeRequests: ClipboardList, autoCloseIssues: ClipboardList };

/** Riepilogo del giorno per le aziende che vendono: una sola lettura, nessuna scrittura. */
export function HomeDaySummary({ memberId }: { memberId: string }) {
  const { data: summary } = useQuery({
    queryKey: ["home-day-summary", memberId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("home_day_summary", { _member_id: memberId });
      if (error) throw new Error(error.message);
      return parseHomeDaySummary(data);
    },
    refetchInterval: 60_000,
  });

  if (!summary) return null;

  const stats: { label: string; value: string; icon: LucideIcon; tone: keyof typeof TONES }[] = [
    { label: "Da preparare", value: String(summary.toPrepare), icon: ClipboardList, tone: "working" },
    { label: "In lavorazione", value: String(summary.inProgress), icon: RefreshCw, tone: "accent" },
    { label: "Pronti", value: String(summary.readyToday), icon: BadgeCheck, tone: "ready" },
    { label: "Consegne oggi", value: String(summary.deliveriesToday), icon: Truck, tone: "working" },
    { label: "Consegnati", value: String(summary.deliveredToday), icon: PackageCheck, tone: "ready" },
    { label: "Incassato oggi", value: formatHomeEuro(summary.collectedToday), icon: Wallet, tone: "accent" },
    { label: "Fatturato oggi", value: formatHomeEuro(summary.invoicedToday), icon: Receipt, tone: "working" },
    { label: "Più venduto", value: summary.topProduct ?? "—", icon: Star, tone: "accent" },
  ];
  const alerts = homeAlerts(summary);

  return (
    <section className="space-y-2 sm:space-y-3" aria-label="Riepilogo di oggi">
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {stats.map((stat, index) => (
          <div key={stat.label} className={cn("flex min-w-0 flex-col items-center rounded-lg border px-1 py-1.5 text-center shadow-sm", TONES[stat.tone].tone)}>
            <span className={cn("flex h-6 w-6 items-center justify-center rounded-md sm:h-8 sm:w-8", TONES[stat.tone].chip)}>
              <stat.icon className="home-icon-animated h-3.5 w-3.5 sm:h-4 sm:w-4" style={{ animationDelay: `${index * 140}ms` }} aria-hidden="true" />
            </span>
            <span className="mt-1 w-full truncate text-[9px] font-medium leading-3 text-muted-foreground sm:text-xs">{stat.label}</span>
            <span className="w-full truncate font-display text-sm font-bold leading-5 sm:text-lg" title={stat.value}>{stat.value}</span>
          </div>
        ))}
      </div>

      {alerts.length ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-destructive">
            <CircleAlert className="home-icon-animated h-4 w-4" aria-hidden="true" />
            Attenzione
          </h2>
          <ul className="mt-1.5 divide-y divide-destructive/15 rounded-lg bg-card/80">
            {alerts.map((alert) => {
              const Icon = ALERT_ICONS[alert.key];
              return (
                <li key={alert.key}>
                  <Link to="/vendite/ordini-clienti" className="flex items-center gap-2 px-2 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{alert.title}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
