import { Link } from "@tanstack/react-router";
import {
  Activity, AlertTriangle, ArrowRight, BarChart3, Bell, Building2, CheckCircle2, ClipboardList, CreditCard, Database,
  LayoutDashboard, LifeBuoy, MoreHorizontal, RefreshCw, ScrollText, Settings, ShoppingCart, TrendingUp, UserPlus, Users, UsersRound,
} from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  barHeight, failedSyncCompanies, markAlertsRead, openTasks, openTickets, PLATFORM_HOME_DEMO, unreadAlerts,
  type HomeTask, type PlatformAlert, type PlatformPath, type PreviewView, type SupportTicket, type TicketStatus,
} from "./platform-home-demo-data";
import { AlertsView, SupportView, SyncView } from "./platform-home-mockup-sections";

type NavEntry = { to: PlatformPath; label: string; short?: string; icon: typeof LayoutDashboard; badge?: number };

const MAIN_NAV: NavEntry[] = [
  { to: "/piattaforma/aziende", label: "Aziende", icon: Building2 },
  { to: "/piattaforma/richieste-vendo", label: "Richieste Vendo", short: "Richieste", icon: ClipboardList, badge: 3 },
  { to: "/piattaforma/utenti", label: "Utenti", icon: Users },
  { to: "/piattaforma/assistenza", label: "Assistenza", icon: LifeBuoy, badge: 2 },
];
const MORE_NAV: NavEntry[] = [
  { to: "/piattaforma/statistiche", label: "Statistiche", icon: BarChart3 },
  { to: "/piattaforma/analisi", label: "Analisi", icon: TrendingUp },
  { to: "/piattaforma/abbonamenti", label: "Abbonamenti", icon: CreditCard },
  { to: "/piattaforma/registro", label: "Registro attività", icon: ScrollText },
  { to: "/piattaforma/team", label: "Team interno", icon: UsersRound },
  { to: "/piattaforma/impostazioni", label: "Impostazioni", icon: Settings },
];

const TASK_ICONS: Record<HomeTask["key"], typeof LayoutDashboard> = { vendo: ClipboardList, avvisi: Bell, assistenza: LifeBuoy, sincronizzazione: RefreshCw };
const FIGURE_ICONS: Record<string, typeof LayoutDashboard> = { ordini: ShoppingCart, aziende: Building2, utenti: UserPlus, incassi: Database, danea: RefreshCw };
const FOCUS = "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const NAV_ITEM = "relative flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-semibold leading-tight sm:min-h-11 sm:flex-row sm:gap-2 sm:px-3 sm:text-sm";

function Source({ show, children }: { show: boolean; children: string }) {
  if (!show) return null;
  return <p className="mt-1 rounded-md border border-dashed border-border bg-muted/60 px-2 py-1 text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]"><span className="font-semibold">Dato reale: </span>{children}</p>;
}

function NavBadge({ value }: { value: number | undefined }) {
  if (!value) return null;
  return <span className="absolute right-1 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground sm:static"><span className="sr-only">da fare: </span>{value}</span>;
}

/** Menu ridotto: sei voci, in basso su telefono e sotto l'intestazione su computer. */
function PreviewNav({ clear, view, onHome }: { clear: boolean; view: PreviewView; onHome: () => void }) {
  return (
    <nav aria-label="Menu piattaforma (anteprima)" className="fixed inset-x-0 bottom-0 z-20 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground sm:static sm:border-t-0 sm:pb-2">
      <ul className="mx-auto grid max-w-6xl grid-cols-6 gap-0.5 px-1 py-1 sm:flex sm:gap-1 sm:px-3 sm:py-0">
        <li className="min-w-0"><button type="button" onClick={onHome} aria-current={view === "pannello" ? "page" : undefined} className={cn(NAV_ITEM, FOCUS, "w-full cursor-pointer", view === "pannello" ? "bg-accent text-accent-foreground" : "text-sidebar-foreground/85 hover:bg-sidebar-accent")}><LayoutDashboard className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden />Pannello</button></li>
        {MAIN_NAV.map((item) => (
          <li key={item.to} className="min-w-0">
            <Link to={item.to} aria-label={item.label} className={cn(NAV_ITEM, FOCUS, "text-sidebar-foreground/85 hover:bg-sidebar-accent")}>
              <item.icon className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden />
              <span className="sm:hidden">{item.short ?? item.label}</span><span className="hidden sm:inline">{item.label}</span>
              <NavBadge value={clear ? undefined : item.badge} />
            </Link>
          </li>
        ))}
        <li className="min-w-0">
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(NAV_ITEM, FOCUS, "w-full cursor-pointer text-sidebar-foreground/85 hover:bg-sidebar-accent")}>
              <MoreHorizontal className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden />Altro
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {MORE_NAV.map((item) => (
                <DropdownMenuItem key={item.to} asChild className="min-h-11 text-base">
                  <Link to={item.to}><item.icon className="h-5 w-5" aria-hidden />{item.label}</Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </li>
      </ul>
    </nav>
  );
}

function TaskRow({ task, showSources, onOpen }: { task: HomeTask; showSources: boolean; onOpen: (view: PreviewView) => void }) {
  const Icon = TASK_ICONS[task.key];
  const buttonClass = "min-h-11 w-full text-base sm:w-auto";
  return (
    <li className="rounded-xl border border-accent/50 bg-accent/15 p-3">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <span className="flex h-14 min-w-14 items-center justify-center rounded-xl bg-sidebar px-2 font-display text-3xl font-bold tabular-nums text-sidebar-primary">{task.count}</span>
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-lg font-semibold leading-6 text-foreground"><Icon className="h-5 w-5 shrink-0" aria-hidden /><span className="min-w-0">{task.label}</span></p>
          <p className="text-sm text-muted-foreground">{task.detail}</p>
        </div>
        <div className="col-span-2 sm:flex sm:justify-end">
          {task.view ? (
            <Button className={buttonClass} onClick={() => onOpen(task.view ?? "pannello")}>{task.action}<ArrowRight aria-hidden /></Button>
          ) : task.to ? (
            <Button asChild className={buttonClass}><Link to={task.to}>{task.action}<ArrowRight aria-hidden /></Link></Button>
          ) : null}
        </div>
      </div>
      <Source show={showSources}>{task.source}</Source>
    </li>
  );
}

export function PlatformHomeMockup() {
  const [showSources, setShowSources] = useState(true);
  const [allClear, setAllClear] = useState(false);
  const demo = PLATFORM_HOME_DEMO;
  const [view, setView] = useState<PreviewView>("pannello");
  const [alerts, setAlerts] = useState<PlatformAlert[]>(() => demo.alerts.map((alert) => ({ ...alert })));
  const [tickets, setTickets] = useState<SupportTicket[]>(() => demo.tickets.map((ticket) => ({ ...ticket, messages: [...ticket.messages] })));
  const unread = allClear ? 0 : unreadAlerts(alerts).length;
  const live: Partial<Record<HomeTask["key"], number>> = { avvisi: unread, assistenza: openTickets(tickets).length, sincronizzazione: failedSyncCompanies(demo.sync.daneaRuns).length };
  const tasks = openTasks(demo.tasks.map((task) => ({ ...task, count: allClear ? 0 : (live[task.key] ?? task.count) })));
  const open = (next: PreviewView) => { setView(next); window.scrollTo({ top: 0 }); };
  const reply = (id: string, text: string) => setTickets((current) => current.map((ticket) => ticket.id === id
    ? { ...ticket, status: ticket.status === "aperta" ? "in_lavorazione" : ticket.status, messages: [...ticket.messages, { id: `${id}-${ticket.messages.length + 1}`, from: "team", who: "Andrea Amato", text, when: "adesso" }] }
    : ticket));
  const setStatus = (id: string, status: TicketStatus) => setTickets((current) => current.map((ticket) => (ticket.id === id ? { ...ticket, status } : ticket)));
  const total = tasks.reduce((sum, task) => sum + task.count, 0);

  return (
    <div className="min-h-screen bg-background pb-24 sm:pb-8">
      <header className="sticky top-0 z-10 bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-xl font-semibold">{demo.greeting}</p>
            <p className="truncate text-sm text-sidebar-foreground/75"><span className="hidden sm:inline">Amministrazione piattaforma · </span>{demo.date}</p>
          </div>
          <Badge className="hidden shrink-0 bg-sidebar-primary text-sidebar-primary-foreground sm:inline-flex">Super amministratore</Badge>
          <button type="button" onClick={() => open("avvisi")} className={cn("relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-sidebar-accent", FOCUS)} aria-label={unread === 0 ? "Avvisi: nessuno da leggere" : `Avvisi: ${unread} da leggere`}>
            <Bell className="h-5 w-5" aria-hidden />
            {unread > 0 && <span aria-hidden className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">{unread}</span>}
          </button>
        </div>
        <PreviewNav clear={allClear} view={view} onHome={() => open("pannello")} />
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-5">
        <div className="rounded-xl border border-dashed border-border bg-card p-3">
          <p className="text-sm font-semibold text-foreground">Anteprima con dati finti: nessun numero è vero e nulla viene salvato.</p>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
            <div className="flex min-h-11 items-center gap-2"><Switch id="mock-sources" checked={showSources} onCheckedChange={setShowSources} /><Label htmlFor="mock-sources" className="text-sm">Mostra da dove arriverebbe ogni dato</Label></div>
            <div className="flex min-h-11 items-center gap-2"><Switch id="mock-clear" checked={allClear} onCheckedChange={setAllClear} /><Label htmlFor="mock-clear" className="text-sm">Prova «niente da fare»</Label></div>
          </div>
        </div>

        {view === "avvisi" && <AlertsView alerts={allClear ? markAlertsRead(alerts, alerts.map((alert) => alert.id)) : alerts} showSources={showSources} onBack={() => open("pannello")} onRead={(ids) => setAlerts((current) => markAlertsRead(current, ids))} onOpenView={open} />}
        {view === "assistenza" && <SupportView tickets={tickets} showSources={showSources} onBack={() => open("pannello")} onReply={reply} onStatus={setStatus} />}
        {view === "sincronizzazione" && <SyncView sync={demo.sync} showSources={showSources} onBack={() => open("pannello")} />}

        {view === "pannello" && <>
        <section aria-labelledby="mock-todo">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 id="mock-todo" className="font-display text-2xl font-bold text-foreground">Da fare ora</h2>
            {total > 0 && <p className="text-base font-semibold text-foreground">{total} in tutto</p>}
          </div>
          {tasks.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-success/40 bg-success/15 p-4">
              <CheckCircle2 className="h-9 w-9 shrink-0 text-success" aria-hidden />
              <div><p className="text-xl font-bold text-foreground">Tutto a posto</p><p className="text-base text-muted-foreground">Nessuna richiesta, avviso o problema da guardare adesso.</p></div>
            </div>
          ) : (
            <ul className="grid gap-2 lg:grid-cols-2">{tasks.map((task) => <TaskRow key={task.key} task={task} showSources={showSources} onOpen={open} />)}</ul>
          )}
        </section>

        <section aria-labelledby="mock-today">
          <h2 id="mock-today" className="mb-2 font-display text-2xl font-bold text-foreground">Oggi</h2>
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            {demo.figures.map((figure) => {
              const Icon = FIGURE_ICONS[figure.key] ?? Activity;
              return (
                <li key={figure.key} className={cn("min-w-0 rounded-xl border p-3", figure.alert ? "border-destructive/40 bg-destructive/10" : "border-border bg-card", figure.key === "danea" && "col-span-2 lg:col-span-1")}>
                  <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sidebar text-sidebar-primary"><Icon className="h-4 w-4" aria-hidden /></span><span className="min-w-0 break-words leading-4">{figure.label}</span></p>
                  <p className="mt-2 font-display text-3xl font-bold leading-9 tabular-nums text-foreground">{figure.value}</p>
                  <p className={cn("flex items-center gap-1 text-sm", figure.alert ? "font-semibold text-destructive" : "text-muted-foreground")}>{figure.alert && <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />}{figure.sub}</p>
                  <Source show={showSources}>{figure.source}</Source>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="mock-week" className="rounded-xl border border-border bg-card p-4">
            <h2 id="mock-week" className="font-display text-2xl font-bold text-foreground">Ultimi 7 giorni</h2>
            <p className="text-sm text-muted-foreground">Ordini al giorno · {demo.days.reduce((sum, day) => sum + day.orders, 0)} in tutto</p>
            <ol className="mt-4 grid h-44 grid-cols-7 items-end gap-2" aria-label="Ordini per giorno">
              {demo.days.map((day) => (
                <li key={day.label} className="flex h-full min-w-0 flex-col items-center justify-end gap-1" aria-label={`${day.label}: ${day.orders} ordini`}>
                  <span className="text-sm font-bold tabular-nums text-foreground" aria-hidden>{day.orders}</span>
                  <span aria-hidden className={cn("w-full max-w-12 rounded-t-md", day.today ? "bg-accent" : "bg-sidebar")} style={{ height: `${barHeight(day.orders, demo.days) * 0.7}%` }} />
                  <span aria-hidden className={cn("text-sm", day.today ? "font-bold text-foreground" : "text-muted-foreground")}>{day.today ? "oggi" : day.label}</span>
                </li>
              ))}
            </ol>
            <Source show={showSources}>{demo.daysSource}</Source>
          </section>

          <section aria-labelledby="mock-activity" className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="mock-activity" className="font-display text-2xl font-bold text-foreground">Ultime attività</h2>
              <Link to="/piattaforma/registro" className={cn("flex min-h-11 shrink-0 items-center gap-1 rounded-md text-sm font-semibold text-foreground underline-offset-4 hover:underline", FOCUS)}>Tutto il registro<ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </div>
            <ul className="divide-y divide-border">
              {demo.activities.map((row) => (
                <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-base leading-6 text-foreground"><span className="font-semibold">{row.who}</span> · <span className="break-words">{row.what}</span></p>
                    <p className="text-sm text-muted-foreground">{row.section}</p>
                  </div>
                  <p className="shrink-0 text-sm text-muted-foreground">{row.when}</p>
                </li>
              ))}
            </ul>
            <Source show={showSources}>{demo.activitiesSource}</Source>
          </section>
        </div>
        </>}
      </main>
    </div>
  );
}
