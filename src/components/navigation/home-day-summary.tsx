import { useRef, useState } from "react";
import { AutoCloseIssueDismissButton } from "@/components/sales/auto-close-issue-dismiss";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BadgeCheck, ChevronRight, CircleAlert, ClipboardList, FileText, PackageCheck, Receipt, RefreshCw, Star, Truck, Wallet, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { HOME_PANELS, parseHomeDayDetail, type HomeDetailRow, type HomePanelKey } from "@/lib/home-day-detail";
import { formatHomeAmount, homeAlerts, parseHomeDaySummary, type HomeAlert } from "@/lib/home-day-summary";
import { cn } from "@/lib/utils";

const TONES = {
  working: { tone: "border-stage-working/40 bg-stage-working/15", chip: "bg-stage-working text-background" },
  accent: { tone: "border-accent/50 bg-accent/20", chip: "bg-accent text-accent-foreground" },
  ready: { tone: "border-stage-ready/40 bg-stage-ready/15", chip: "bg-stage-ready text-background" },
} as const;

const ALERT_ICONS: Record<HomeAlert["key"], LucideIcon> = { pendingDdt: FileText, changeRequests: ClipboardList, autoCloseIssues: ClipboardList };
const show = (value: number | null) => (value === null ? "—" : String(value));
const AMOUNT_PANELS: ReadonlySet<HomePanelKey> = new Set(["collectedToday", "invoicedToday", "topProducts"]);
const FOCUS = "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** Home precedente (solo per il confronto in /home-anteprima). Riepilogo del giorno per le aziende che vendono: solo letture; ogni riquadro apre il proprio elenco. */
export function HomeDaySummary({ memberId }: { memberId: string }) {
  const [panel, setPanel] = useState<HomePanelKey | null>(null);
  // Alla chiusura il focus torna al riquadro da cui si è partiti.
  const opener = useRef<HTMLButtonElement | null>(null);
  const open = (key: HomePanelKey, button: HTMLButtonElement) => {
    opener.current = button;
    setPanel(key);
  };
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

  const stats: { panel: HomePanelKey; label: string; value: string; icon: LucideIcon; tone: keyof typeof TONES }[] = [
    { panel: "toPrepare", label: "Da preparare", value: show(summary.toPrepare), icon: ClipboardList, tone: "working" },
    { panel: "inProgress", label: "In lavorazione", value: show(summary.inProgress), icon: RefreshCw, tone: "accent" },
    { panel: "readyToday", label: "Pronti", value: show(summary.readyToday), icon: BadgeCheck, tone: "ready" },
    { panel: "deliveriesToday", label: "Consegne oggi", value: show(summary.deliveriesToday), icon: Truck, tone: "working" },
    { panel: "deliveredToday", label: "Consegnati", value: show(summary.deliveredToday), icon: PackageCheck, tone: "ready" },
    { panel: "collectedToday", label: "Incassato oggi", value: formatHomeAmount(summary.collectedToday), icon: Wallet, tone: "accent" },
    { panel: "invoicedToday", label: "Fatturato oggi", value: formatHomeAmount(summary.invoicedToday), icon: Receipt, tone: "working" },
    { panel: "topProducts", label: "Più venduto", value: summary.topProduct ?? "—", icon: Star, tone: "accent" },
  ];
  const alerts = homeAlerts(summary);

  return (
    <section className="space-y-2 sm:space-y-3" aria-label="Riepilogo di oggi">
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {stats.map((stat, index) => (
          <button
            key={stat.panel}
            type="button"
            onClick={(event) => open(stat.panel, event.currentTarget)}
            aria-haspopup="dialog"
            aria-label={`${stat.label}: ${stat.value}. Apri l'elenco`}
            className={cn("flex min-h-11 min-w-0 cursor-pointer flex-col items-center rounded-lg border px-1 py-1.5 text-center shadow-sm transition-transform active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100", FOCUS, TONES[stat.tone].tone)}
          >
            <span className={cn("flex h-6 w-6 items-center justify-center rounded-md sm:h-8 sm:w-8", TONES[stat.tone].chip)}>
              <stat.icon className="home-icon-animated h-3.5 w-3.5 sm:h-4 sm:w-4" style={{ animationDelay: `${index * 140}ms` }} aria-hidden="true" />
            </span>
            <span className="mt-1 w-full truncate text-[9px] font-medium leading-3 text-muted-foreground sm:text-xs">{stat.label}</span>
            <span className="w-full truncate font-display text-sm font-bold leading-5 sm:text-lg" title={stat.value}>{stat.value}</span>
          </button>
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
                  <button type="button" onClick={(event) => open(alert.key, event.currentTarget)} aria-haspopup="dialog" className={cn("flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium", FOCUS)}>
                    <Icon className="h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{alert.title}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <HomeDayPanel memberId={memberId} panel={panel} onClose={() => setPanel(null)} onClosed={() => opener.current?.focus()} />
    </section>
  );
}

/** Pannello dal basso: l'elenco dietro il numero del riquadro, in sola lettura tranne «Segna come controllato». */
function HomeDayPanel({ memberId, panel, onClose, onClosed }: { memberId: string; panel: HomePanelKey | null; onClose: () => void; onClosed: () => void }) {
  // L'ultimo pannello resta montato durante la chiusura, così l'animazione non mostra un pannello vuoto.
  const [last, setLast] = useState<HomePanelKey>("toPrepare");
  if (panel && panel !== last) setLast(panel);
  const shown = panel ?? last;
  const meta = HOME_PANELS[shown];

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["home-day-detail", memberId, shown],
    enabled: panel !== null,
    queryFn: async () => {
      const { data: raw, error } = await supabase.rpc("home_day_detail", { _member_id: memberId, _panel: shown });
      if (error) throw new Error(error.message);
      const parsed = parseHomeDayDetail(shown, raw);
      if (!parsed) throw new Error("Elenco non disponibile");
      return parsed;
    },
    staleTime: 30_000,
  });

  return (
    <Sheet open={panel !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent
        side="bottom"
        onCloseAutoFocus={(event) => { event.preventDefault(); onClosed(); }}
        className="mx-auto flex max-h-[85dvh] w-full max-w-xl flex-col gap-0 rounded-t-2xl p-0 data-[state=closed]:duration-150 data-[state=open]:duration-200 motion-reduce:animate-none! motion-reduce:transition-none!"
      >
        <SheetHeader className="shrink-0 space-y-0.5 border-b px-4 py-3 pr-12 text-left">
          <SheetTitle className="font-display text-base">{meta.title}</SheetTitle>
          <SheetDescription className="text-xs">
            {data ? (data.rows.length === 1 ? "1 voce" : `${data.rows.length} voci`) : "Elenco di sola lettura"}
            {data && !data.canSeeAmounts && AMOUNT_PANELS.has(shown) ? " · importi non visibili con il tuo ruolo" : ""}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain" aria-live="polite">
          {isPending ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">Carico l'elenco…</p>
          ) : isError ? (
            <div className="space-y-2 px-4 py-6 text-sm">
              <p>Non riesco a leggere l'elenco.</p>
              <Button type="button" variant="outline" className="min-h-11" onClick={() => void refetch()}>Riprova</Button>
            </div>
          ) : data.rows.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">{meta.empty}</p>
          ) : (
            <ul className="divide-y">
              {data.rows.map((row) => (
                <li key={row.key}>
                  {row.orderId && shown === "autoCloseIssues" ? (
                    <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1 py-1 pr-4">
                      <Link to="/vendite/ordini-clienti" search={{ ordine: row.orderId }} className={cn("flex min-h-11 min-w-0 flex-1 basis-56 items-center gap-2 px-4 py-1", FOCUS, "focus-visible:ring-inset focus-visible:ring-offset-0")}>
                        <PanelRow row={row} />
                      </Link>
                      <AutoCloseIssueDismissButton orderId={row.orderId} label={row.title} />
                    </div>
                  ) : row.orderId ? (
                    <Link to="/vendite/ordini-clienti" search={{ ordine: row.orderId }} className={cn("flex min-h-11 items-center gap-2 px-4 py-2", FOCUS, "focus-visible:ring-inset focus-visible:ring-offset-0")}>
                      <PanelRow row={row} />
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  ) : (
                    <div className="flex min-h-11 items-center gap-2 px-4 py-2"><PanelRow row={row} /></div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {meta.page ? (
          <div className="shrink-0 border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Button asChild className="min-h-11 w-full">
              <Link to={meta.page}>Apri pagina</Link>
            </Button>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function PanelRow({ row }: { row: HomeDetailRow }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{row.title}</span>
        {row.subtitle ? <span className="block text-xs break-words text-muted-foreground">{row.subtitle}</span> : null}
      </span>
      {row.trailing ? <span className="shrink-0 text-right text-xs font-semibold tabular-nums">{row.trailing}</span> : null}
    </>
  );
}
