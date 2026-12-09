import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Bell, Building2, CheckCircle2, ClipboardList, LifeBuoy, RefreshCw, ShoppingCart, Users } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { DEMO_ALERTS, DEMO_STATS, DEMO_SYNC, DEMO_TASKS, pendingTasks, type DemoTaskKey } from "./platform-control-demo-data";

const FOCUS = "focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";
const ENTER = "animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none";
const when = (iso: string) => new Date(iso).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

const TASK_STYLE: Record<DemoTaskKey, { icon: typeof Bell; card: string; tone: string; action: string }> = {
  vendita: { icon: ClipboardList, card: "border-accent/50 bg-accent/20 hover:bg-accent/30", tone: "bg-accent text-accent-foreground", action: "Apri richieste" },
  assistenza: { icon: LifeBuoy, card: "border-stage-working/40 bg-stage-working/15 hover:bg-stage-working/20", tone: "bg-stage-working text-background", action: "Apri assistenza" },
  sincronizzazione: { icon: RefreshCw, card: "border-destructive/40 bg-destructive/10 hover:bg-destructive/15", tone: "bg-destructive text-destructive-foreground", action: "Vedi dettaglio" },
  avvisi: { icon: Bell, card: "border-primary/30 bg-primary/10 hover:bg-primary/15", tone: "bg-primary text-primary-foreground", action: "Apri avvisi" },
};
const TASK_ROW = "grid min-h-16 w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3 text-left transition duration-200 hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none";

/** Anteprima del Pannello: dati finti, stato solo in memoria. */
export function PlatformDashboardMockup() {
  const [allClear, setAllClear] = useState(false);
  const [view, setView] = useState<"pannello" | "sincronizzazione" | "avvisi">("pannello");
  const tasks = pendingTasks(allClear ? DEMO_TASKS.map((t) => ({ ...t, count: 0 })) : DEMO_TASKS);
  const stats = [
    { label: "Aziende registrate", value: DEMO_STATS.companies, sub: `${DEMO_STATS.activeCompanies} attive`, icon: Building2, to: "/piattaforma/aziende" as const, card: "border-stage-working/40 bg-stage-working/15", tone: "bg-stage-working text-background" },
    { label: "Utenti registrati", value: DEMO_STATS.users, sub: "tutte le aziende", icon: Users, to: "/piattaforma/utenti" as const, card: "border-stage-ready/40 bg-stage-ready/15", tone: "bg-stage-ready text-background" },
    { label: "Ordini oggi", value: DEMO_STATS.ordersToday, sub: `${DEMO_STATS.ordersMonth} questo mese`, icon: ShoppingCart, to: "/piattaforma/ordini-anteprima" as const, card: "border-accent/50 bg-accent/20", tone: "bg-accent text-accent-foreground" },
  ];

  if (view !== "pannello") {
    return (
      <div className={cn("space-y-4", ENTER)}>
        <Button variant="ghost" className="-ml-3 min-h-11" onClick={() => setView("pannello")}><ArrowLeft className="h-4 w-4" aria-hidden />Pannello</Button>
        {view === "sincronizzazione" ? (
          <>
            <h1 className="font-display text-xl font-semibold">Problemi di sincronizzazione</h1>
            <Section title="Invii Danea non riusciti">
              {DEMO_SYNC.failedRuns.map((r) => <Row key={r.id} title={r.company} sub={r.error} meta={when(r.at)} />)}
            </Section>
            <Section title="Prodotti saltati nell'ultimo invio">
              {DEMO_SYNC.issues.map((i) => <Row key={i.id} title={`${i.company} · prodotto ${i.productCode}`} sub={i.reason} meta={i.field} />)}
            </Section>
            <Section title="Accessi Danea rifiutati">
              {DEMO_SYNC.authFailures.map((f) => <Row key={f.id} title={f.username} sub={`${f.reason}. Non è possibile sapere di quale azienda.`} meta={when(f.at)} />)}
            </Section>
          </>
        ) : (
          <>
            <h1 className="font-display text-xl font-semibold">Avvisi da gestire</h1>
            <Section title="Non ancora gestiti">
              {DEMO_ALERTS.map((a) => <Row key={a.id} title={a.title} sub={a.body} meta={when(a.at)} />)}
            </Section>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="font-display text-xl font-semibold">Pannello</h1>
          <Badge variant="outline">Anteprima · dati finti</Badge>
        </div>
        <div className="flex min-h-11 items-center gap-2">
          <Switch id="all-clear" checked={allClear} onCheckedChange={setAllClear} />
          <Label htmlFor="all-clear" className="text-sm text-muted-foreground">Prova «niente da fare»</Label>
        </div>
      </header>

      <ul className="grid gap-2 sm:grid-cols-3">
        {stats.map((s) => (
          <li key={s.label} className="min-w-0">
            <Link to={s.to} className={cn("grid min-h-20 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border p-3 transition duration-200 hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transform-none motion-reduce:transition-none", FOCUS, s.card)}>
              <span className={cn("flex h-10 w-10 items-center justify-center rounded-lg", s.tone)}><s.icon className="h-5 w-5" aria-hidden /></span>
              <span className="min-w-0">
                <span className="block font-display text-3xl font-bold leading-none tabular-nums">{s.value}</span>
                <span className="block text-sm font-medium">{s.label}</span>
                <span className="block text-xs text-muted-foreground">{s.sub}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="todo-title" className="space-y-3">
        <h2 id="todo-title" className="text-lg font-semibold">Da fare adesso</h2>
        {tasks.length === 0 ? (
          <div className={cn("flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-stage-ready/40 bg-stage-ready/15 p-6 text-center", ENTER)}>
            <CheckCircle2 className="h-8 w-8 text-stage-ready" aria-hidden />
            <p className="font-semibold">Tutto in ordine</p>
          </div>
        ) : (
          <ul className={cn("grid gap-2 sm:grid-cols-2", ENTER)}>
            {tasks.map((task) => {
              const style = TASK_STYLE[task.key];
              const body = (
                <>
                  <span className={cn("flex h-10 w-10 items-center justify-center rounded-lg", style.tone)}><style.icon className="h-5 w-5" aria-hidden /></span>
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-semibold">{task.label}</span>
                    <span className="block break-words text-xs text-muted-foreground">{task.detail}</span>
                    <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary">{style.action}<ArrowRight className="h-3.5 w-3.5" aria-hidden /></span>
                  </span>
                  <span className="font-display text-3xl font-bold tabular-nums">{task.count}</span>
                </>
              );
              const cls = cn(TASK_ROW, FOCUS, style.card);
              return (
                <li key={task.key} className="min-w-0">
                  {task.key === "vendita" && <Link to="/piattaforma/richieste-vendo" className={cls}>{body}</Link>}
                  {task.key === "assistenza" && <Link to="/piattaforma/assistenza" className={cls}>{body}</Link>}
                  {(task.key === "sincronizzazione" || task.key === "avvisi") && <button type="button" className={cls} onClick={() => setView(task.key === "avvisi" ? "avvisi" : "sincronizzazione")}>{body}</button>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-muted-foreground">{title}</h2>
      <ul className="space-y-2">{children}</ul>
    </section>
  );
}

function Row({ title, sub, meta }: { title: string; sub: string; meta: string }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-xl border border-border bg-card p-3 text-sm">
      <div className="min-w-0"><p className="break-words font-medium">{title}</p><p className="break-words text-muted-foreground">{sub}</p></div>
      <p className="shrink-0 text-xs text-muted-foreground">{meta}</p>
    </li>
  );
}
