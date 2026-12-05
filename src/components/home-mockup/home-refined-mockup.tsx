import { useState, type ReactNode } from "react";
import {
  ArrowDown, ArrowRight, ArrowUp, BadgeCheck, CalendarDays, CheckCircle2, ChevronRight, CircleAlert, ClipboardList, Info,
  LayoutGrid, Package, RefreshCw, RotateCcw, Settings, ShoppingCart, Star, Store, Truck, Warehouse, type LucideIcon,
} from "lucide-react";

import { DashboardGrid } from "@/components/navigation/dashboard-grid";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** Anteprima grafica della Home migliorata: solo dati finti e stato locale, nessuna lettura o scrittura. */

type SectionKey = "operativa" | "economico" | "venduto" | "attenzione" | "attivita" | "aree";
type Scenario = "normale" | "ordine" | "caricamento";
type Role = "amministratore" | "trasportatore";
type Period = "oggi" | "ieri" | "settimana" | "mese";

const SECTIONS: Record<SectionKey, { label: string; amounts?: boolean; span: string }> = {
  operativa: { label: "Situazione operativa", span: "lg:col-span-2" },
  economico: { label: "Andamento economico", amounts: true, span: "" },
  venduto: { label: "Prodotto più venduto", span: "" },
  attenzione: { label: "Attenzione", span: "lg:col-span-2" },
  attivita: { label: "Le tue attività", span: "lg:col-span-2" },
  aree: { label: "Vai a", span: "lg:col-span-2" },
};
const DEFAULT_ORDER: SectionKey[] = ["operativa", "attenzione", "economico", "venduto", "attivita", "aree"];

const INDICATORS = [
  { key: "toPrepare", label: "Da preparare", value: 7, icon: ClipboardList, color: "text-stage-working" },
  { key: "inProgress", label: "In lavorazione", value: 3, icon: RefreshCw, color: "text-warning" },
  { key: "ready", label: "Pronti", value: 12, icon: BadgeCheck, color: "text-success" },
] as const;
type IndicatorKey = (typeof INDICATORS)[number]["key"] | "deliveries";

const ECONOMY: Record<Period, { label: string; invoiced: string; collected: string }> = {
  oggi: { label: "Oggi", invoiced: "4.218,60 €", collected: "2.940,00 €" },
  ieri: { label: "Ieri", invoiced: "5.102,35 €", collected: "4.480,20 €" },
  settimana: { label: "Settimana", invoiced: "27.640,90 €", collected: "21.305,75 €" },
  mese: { label: "Mese", invoiced: "31.859,50 €", collected: "24.245,95 €" },
};

const ACTIVITIES: { key: string; label: string; info: string; icon: LucideIcon; color: string }[] = [
  { key: "preparazione", label: "Preparazione", info: "7 ordini da preparare", icon: ClipboardList, color: "text-stage-working" },
  { key: "lista", label: "Lista della spesa", info: "23 articoli da acquistare", icon: ShoppingCart, color: "text-warning" },
  { key: "consegne", label: "Consegne", info: "6 consegne da fare", icon: Truck, color: "text-success" },
  { key: "tramogge", label: "Tramogge", info: "3 postazioni · 1 libera, 2 occupate", icon: Package, color: "text-primary" },
  { key: "ordini", label: "Ordini clienti", info: "2 ordini da controllare", icon: Store, color: "text-stage-working" },
  { key: "inventario", label: "Inventario", info: "Ultimo conteggio: ieri", icon: Warehouse, color: "text-primary" },
];
const DEFAULT_ACTIVITIES = ["preparazione", "lista", "consegne", "tramogge"];

const AREAS: { label: string; icon: LucideIcon }[] = [
  { label: "Vendite", icon: Store },
  { label: "Acquisti", icon: ShoppingCart },
  { label: "Magazzino", icon: Warehouse },
  { label: "Impostazioni", icon: Settings },
];

const FOCUS = "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const CARD = "rounded-xl border border-border/70 bg-card";

export function HomeRefinedMockup() {
  const [version, setVersion] = useState<"attuale" | "migliorata">("migliorata");
  const [scenario, setScenario] = useState<Scenario>("normale");
  const [role, setRole] = useState<Role>("amministratore");

  return (
    <div className="mx-auto w-full max-w-4xl space-y-3">
      <div className="space-y-2 rounded-xl border border-dashed border-border bg-muted/40 p-2.5 text-xs">
        <p className="font-semibold">Comandi dell'anteprima <span className="font-normal text-foreground/70">(non faranno parte della Home)</span></p>
        <Choice label="Versione" value={version} onChange={setVersion} options={[["attuale", "Attuale"], ["migliorata", "Migliorata"]]} />
        {version === "migliorata" ? (
          <>
            <Choice label="Esempio" value={scenario} onChange={setScenario} options={[["normale", "Con avvisi"], ["ordine", "Tutto in ordine"], ["caricamento", "In caricamento"]]} />
            <Choice label="Visto da" value={role} onChange={setRole} options={[["amministratore", "Amministratore"], ["trasportatore", "Solo trasportatore"]]} />
          </>
        ) : (
          <p className="text-foreground/70">Questa è la Home di oggi, con i tuoi dati veri, così com'è.</p>
        )}
      </div>

      {version === "attuale" ? <DashboardGrid dashboard="main" /> : <RefinedHome scenario={scenario} role={role} />}
    </div>
  );
}

function Choice<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (value: T) => void; options: [T, string][] }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-16 shrink-0 text-foreground/70">{label}</span>
      {options.map(([key, text]) => (
        <Button key={key} type="button" size="sm" variant={value === key ? "default" : "outline"} aria-pressed={value === key} className="h-8 px-2.5 text-xs" onClick={() => onChange(key)}>
          {text}
        </Button>
      ))}
    </div>
  );
}

function RefinedHome({ scenario, role }: { scenario: Scenario; role: Role }) {
  const [order, setOrder] = useState<SectionKey[]>(DEFAULT_ORDER);
  const [hidden, setHidden] = useState<SectionKey[]>([]);
  const [hiddenIndicators, setHiddenIndicators] = useState<IndicatorKey[]>([]);
  const [activities, setActivities] = useState<string[]>(DEFAULT_ACTIVITIES);
  const [period, setPeriod] = useState<Period>("oggi");
  const [customizing, setCustomizing] = useState(false);

  const loading = scenario === "caricamento";
  const canSeeAmounts = role === "amministratore";
  const allowed = (key: SectionKey) => canSeeAmounts || !SECTIONS[key].amounts;
  const visible = order.filter((key) => allowed(key) && !hidden.includes(key));
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  const move = (key: SectionKey, delta: -1 | 1) => setOrder((current) => {
    const from = current.indexOf(key);
    const to = from + delta;
    if (to < 0 || to >= current.length) return current;
    const next = [...current];
    [next[from], next[to]] = [next[to] as SectionKey, next[from] as SectionKey];
    return next;
  });
  const reset = () => { setOrder(DEFAULT_ORDER); setHidden([]); setHiddenIndicators([]); setActivities(DEFAULT_ACTIVITIES); };

  const sections: Record<SectionKey, ReactNode> = {
    operativa: (
      <Section title="Situazione operativa">
        <div className="grid gap-2 lg:grid-cols-[3fr_2fr]">
          <div className="grid grid-cols-3 gap-2">
            {INDICATORS.filter((item) => !hiddenIndicators.includes(item.key)).map((item) => (
              <button key={item.key} type="button" className={cn(CARD, FOCUS, "flex min-h-16 min-w-0 cursor-pointer flex-col justify-between px-2.5 py-2 text-left transition-colors hover:border-primary/40")}>
                <span className="flex items-center justify-between gap-1">
                  {loading ? <Skeleton className="h-7 w-8" /> : <span className="font-display text-2xl font-bold leading-7 tabular-nums">{item.value}</span>}
                  <item.icon className={cn("h-4 w-4 shrink-0", item.color)} aria-hidden="true" />
                </span>
                <span className="text-xs font-medium leading-4 text-foreground/75">{item.label}</span>
              </button>
            ))}
          </div>
          {hiddenIndicators.includes("deliveries") ? null : (
            <button type="button" className={cn(CARD, FOCUS, "flex min-h-16 min-w-0 cursor-pointer flex-col justify-center gap-1.5 px-3 py-2 text-left transition-colors hover:border-primary/40")}>
              <span className="flex items-center justify-between gap-2 text-xs font-medium text-foreground/75">
                <span className="flex items-center gap-1.5"><Truck className="h-4 w-4 text-success" aria-hidden="true" />Consegne di oggi</span>
                {loading ? <Skeleton className="h-4 w-20" /> : <span><strong className="font-display text-base font-bold text-foreground tabular-nums">12</strong> di 18 effettuate</span>}
              </span>
              <Progress value={loading ? 0 : 67} className="h-1.5 bg-success/15 [&>div]:bg-success" aria-label="Consegne effettuate: 12 di 18" />
              {loading ? null : <span className="text-[11px] leading-4 text-foreground/70">6 ancora da fare</span>}
            </button>
          )}
        </div>
      </Section>
    ),
    economico: (
      <Section title="Andamento economico" aside={
        <div className="flex gap-1" role="group" aria-label="Periodo">
          {(Object.keys(ECONOMY) as Period[]).map((key) => (
            <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)}
              className={cn(FOCUS, "h-7 cursor-pointer rounded-full px-2 text-[11px] font-medium transition-colors", period === key ? "bg-primary text-primary-foreground" : "text-foreground/70 hover:bg-muted")}>
              {ECONOMY[key].label}
            </button>
          ))}
        </div>
      }>
        <div className={cn(CARD, "grid grid-cols-2 divide-x divide-border/70")}>
          {([["Fatturato", ECONOMY[period].invoiced], ["Incassato", ECONOMY[period].collected]] as const).map(([label, value]) => (
            <button key={label} type="button" className={cn(FOCUS, "min-h-16 min-w-0 cursor-pointer rounded-xl px-3 py-2 text-left")}>
              <span className="block text-xs font-medium text-foreground/75">{label}</span>
              {loading ? <Skeleton className="mt-1 h-6 w-24" /> : <span className="block font-display text-lg font-bold leading-7 tabular-nums sm:text-xl">{value}</span>}
            </button>
          ))}
        </div>
      </Section>
    ),
    venduto: (
      <Section title="Prodotto più venduto" aside={<span className="text-[11px] text-foreground/70">Oggi</span>}>
        <button type="button" className={cn(CARD, FOCUS, "flex min-h-16 w-full min-w-0 cursor-pointer items-start gap-2.5 px-3 py-2 text-left")}>
          <Star className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          {loading ? <Skeleton className="h-10 flex-1" /> : (
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-5">Pomodoro ciliegino di Pachino IGP — cassetta da 3 kg</span>
              <span className="mt-0.5 block text-xs text-foreground/75">
                <strong className="font-display text-sm text-foreground tabular-nums">184 kg</strong>
                {canSeeAmounts ? <> · <span className="tabular-nums">512,40 €</span></> : null}
              </span>
              <span className="mt-0.5 block text-[11px] leading-4 text-foreground/65">Primo per valore venduto nei DDT di oggi</span>
            </span>
          )}
          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-foreground/50" aria-hidden="true" />
        </button>
      </Section>
    ),
    attenzione: loading ? null : scenario === "ordine" ? (
      <p className="flex w-fit items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-3 py-1.5 text-xs font-semibold text-success">
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />Tutto in ordine
      </p>
    ) : (
      <Section title="Attenzione">
        <ul className={cn(CARD, "divide-y divide-border/70")}>
          <AlertRow urgent title="2 richieste di modifica in attesa" hint="Da decidere" />
          <AlertRow urgent title="1 ordine da controllare" hint="Chiusura automatica non riuscita" />
          <AlertRow title="156 DDT di clienti non collegati all'app" hint="Nessun ordine da abbinare" />
        </ul>
      </Section>
    ),
    attivita: (
      <Section title="Le tue attività">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {ACTIVITIES.filter((item) => activities.includes(item.key)).map((item) => (
            <button key={item.key} type="button" className={cn(CARD, FOCUS, "flex min-h-16 min-w-0 cursor-pointer items-start gap-2 px-2.5 py-2 text-left transition-colors hover:border-primary/40")}>
              <item.icon className={cn("home-icon-animated mt-0.5 h-4 w-4 shrink-0", item.color)} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-5">{item.label}</span>
                {loading ? <Skeleton className="mt-1 h-3.5 w-24" /> : <span className="block text-xs leading-4 text-foreground/75">{item.info}</span>}
              </span>
            </button>
          ))}
        </div>
      </Section>
    ),
    aree: (
      <Section title="Vai a">
        <div className="grid grid-cols-4 gap-2">
          {AREAS.map((area) => (
            <button key={area.label} type="button" className={cn(CARD, FOCUS, "flex h-14 min-w-0 cursor-pointer flex-col items-center justify-center gap-1 transition-colors hover:border-primary/40")}>
              <area.icon className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="text-[11px] font-semibold leading-3">{area.label}</span>
            </button>
          ))}
        </div>
      </Section>
    ),
  };

  return (
    <div className="space-y-3">
      <section className="relative overflow-hidden rounded-xl bg-sidebar px-4 py-3 text-sidebar-foreground sm:px-5 sm:py-4">
        <div className="absolute -right-10 -top-16 h-36 w-36 rounded-full bg-sidebar-primary/10" aria-hidden="true" />
        <div className="relative flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/80">Azienda di esempio</p>
            <h2 className="mt-0.5 text-xl font-semibold tracking-tight sm:text-2xl">Bentornato, Andrea</h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-sidebar-primary sm:text-sm">
              <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />Sabato 5 dicembre
            </p>
          </div>
          <button type="button" onClick={() => setCustomizing(true)} aria-haspopup="dialog" aria-label="Personalizza Home"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground transition-transform active:scale-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar motion-reduce:transition-none">
            <LayoutGrid className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        {visible.map((key) => (sections[key] ? <div key={key} className={cn("min-w-0", SECTIONS[key].span)}>{sections[key]}</div> : null))}
      </div>

      <Sheet open={customizing} onOpenChange={setCustomizing}>
        <SheetContent side="bottom" className="mx-auto flex max-h-[85dvh] w-full max-w-xl flex-col gap-0 rounded-t-2xl p-0 motion-reduce:animate-none! motion-reduce:transition-none!">
          <SheetHeader className="shrink-0 space-y-0.5 border-b px-4 py-3 pr-12 text-left">
            <SheetTitle className="font-display text-base">Personalizza Home</SheetTitle>
            <SheetDescription className="text-xs">Scegli cosa vedere e in che ordine. Vale solo per te, in questa azienda.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3">
            <Group title="Sezioni e ordine">
              {order.map((key, index) => (
                <li key={key} className="flex min-h-11 items-center gap-2">
                  <span className="min-w-0 flex-1 text-sm">
                    {SECTIONS[key].label}
                    {allowed(key) ? null : <span className="block text-[11px] text-foreground/65">Non disponibile con il tuo ruolo</span>}
                  </span>
                  <Button type="button" size="icon" variant="ghost" className="h-9 w-9" disabled={index === 0} aria-label={`Sposta su ${SECTIONS[key].label}`} onClick={() => move(key, -1)}><ArrowUp className="h-4 w-4" /></Button>
                  <Button type="button" size="icon" variant="ghost" className="h-9 w-9" disabled={index === order.length - 1} aria-label={`Sposta giù ${SECTIONS[key].label}`} onClick={() => move(key, 1)}><ArrowDown className="h-4 w-4" /></Button>
                  <Switch checked={allowed(key) && !hidden.includes(key)} disabled={!allowed(key)} aria-label={`Mostra ${SECTIONS[key].label}`} onCheckedChange={() => setHidden((current) => toggle(current, key))} />
                </li>
              ))}
            </Group>
            <Group title="Indicatori operativi">
              {([...INDICATORS.map((item) => [item.key, item.label] as const), ["deliveries", "Consegne di oggi"] as const]).map(([key, label]) => (
                <li key={key} className="flex min-h-11 items-center justify-between gap-2 text-sm">
                  {label}
                  <Switch checked={!hiddenIndicators.includes(key)} aria-label={`Mostra ${label}`} onCheckedChange={() => setHiddenIndicators((current) => toggle(current, key))} />
                </li>
              ))}
            </Group>
            <Group title="Attività preferite">
              {ACTIVITIES.map((item) => (
                <li key={item.key} className="flex min-h-11 items-center justify-between gap-2 text-sm">
                  {item.label}
                  <Switch checked={activities.includes(item.key)} aria-label={`Mostra ${item.label}`} onCheckedChange={() => setActivities((current) => toggle(current, item.key))} />
                </li>
              ))}
            </Group>
          </div>
          <div className="flex shrink-0 gap-2 border-t px-4 py-3">
            <Button type="button" variant="outline" className="h-11 flex-1" onClick={reset}><RotateCcw className="h-4 w-4" />Ripristina</Button>
            <Button type="button" className="h-11 flex-1" onClick={() => setCustomizing(false)}>Fatto</Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <div className="mb-1.5 flex min-h-7 items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
          <span className="h-3.5 w-1 rounded-full bg-accent" aria-hidden="true" />{title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground/65">{title}</h3>
      <ul className="mt-1 divide-y divide-border/70">{children}</ul>
    </div>
  );
}

function AlertRow({ title, hint, urgent = false }: { title: string; hint: string; urgent?: boolean }) {
  const Icon = urgent ? CircleAlert : Info;
  return (
    <li>
      <button type="button" className={cn(FOCUS, "flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border-l-4 px-2.5 py-1.5 text-left", urgent ? "border-l-destructive" : "border-l-border")}>
        <Icon className={cn("h-4 w-4 shrink-0", urgent ? "text-destructive" : "text-foreground/60")} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium leading-5">{title}</span>
          <span className="block text-[11px] leading-4 text-foreground/70">{urgent ? "Urgente" : "Informativo"} · {hint}</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-foreground/50" aria-hidden="true" />
      </button>
    </li>
  );
}
