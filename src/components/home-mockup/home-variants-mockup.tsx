import {
  ArrowRight,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  FileText,
  Layers3,
  LayoutGrid,
  Link2,
  ListChecks,
  RefreshCw,
  Settings,
  ShoppingBasket,
  ShoppingCart,
  Store,
  Truck,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type HomeVariant = "operativa" | "priorita" | "essenziale";
type Tone = "accent" | "working" | "success" | "muted";

type Metric = {
  label: string;
  value: string;
  icon: LucideIcon;
  tone: Tone;
};

type Task = {
  title: string;
  detail: string;
  count?: string;
  icon: LucideIcon;
  status?: string;
};

const METRICS: Metric[] = [
  { label: "Da preparare", value: "5", icon: ClipboardList, tone: "working" },
  { label: "In lavorazione", value: "1", icon: RefreshCw, tone: "accent" },
  { label: "Consegne oggi", value: "8", icon: Truck, tone: "success" },
  { label: "Completati oggi", value: "18", icon: CheckCircle2, tone: "success" },
];

const TASKS: Task[] = [
  { title: "Preparazione", detail: "5 ordini da preparare", count: "5", icon: ClipboardList },
  { title: "Lista della spesa", detail: "12 articoli da acquistare", count: "12", icon: ShoppingCart },
  { title: "Consegne", detail: "8 consegne da completare", count: "8", icon: Truck },
  { title: "Tramogge", detail: "Linea di preparazione", icon: Layers3, status: "Postazione 1 online" },
];

const AREAS = [
  { title: "Acquisti", detail: "Fornitori, ordini, inventario.", icon: ShoppingBasket },
  { title: "Vendite", detail: "Clienti, prodotti, consegne.", icon: Store },
  { title: "B2B", detail: "Rapporti con clienti e fornitori.", icon: Link2 },
  { title: "Impostazioni", detail: "Azienda, account, postazioni.", icon: Settings },
];

const ALERTS = [
  { title: "1 ordine da controllare", icon: ClipboardList },
  { title: "1 DDT da abbinare", icon: FileText },
];

const toneClasses: Record<Tone, string> = {
  accent: "bg-accent/15 text-accent-foreground",
  working: "bg-stage-working/10 text-stage-working",
  success: "bg-stage-ready/10 text-stage-ready",
  muted: "bg-muted text-muted-foreground",
};

/** Tre proposte puramente visive: dati statici, nessun collegamento operativo. */
export function HomeVariantsMockup() {
  const [variant, setVariant] = useState<HomeVariant>("operativa");

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 pb-8">
      <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground">
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning-foreground" aria-hidden="true" />
        <p><span className="font-semibold">Solo anteprima visiva.</span> Dati finti, riquadri non operativi e home reale invariata.</p>
      </div>

      <Tabs value={variant} onValueChange={(value) => setVariant(value as HomeVariant)}>
        <TabsList className="grid h-auto w-full grid-cols-3 gap-1" aria-label="Proposte grafiche per la home">
          <TabsTrigger value="operativa" className="min-w-0 flex-col gap-0.5 px-1 py-2">
            <span>A · Operativa</span>
            <span className="hidden text-[10px] font-normal text-muted-foreground sm:block">Come la terza immagine</span>
          </TabsTrigger>
          <TabsTrigger value="priorita" className="min-w-0 flex-col gap-0.5 px-1 py-2">
            <span>B · Priorità</span>
            <span className="hidden text-[10px] font-normal text-muted-foreground sm:block">Come la seconda immagine</span>
          </TabsTrigger>
          <TabsTrigger value="essenziale" className="min-w-0 flex-col gap-0.5 px-1 py-2">
            <span>C · Essenziale</span>
            <span className="hidden text-[10px] font-normal text-muted-foreground sm:block">Come la prima immagine</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="operativa" className="mt-4 focus-visible:outline-none">
          <Operativa />
        </TabsContent>
        <TabsContent value="priorita" className="mt-4 focus-visible:outline-none">
          <Priorita />
        </TabsContent>
        <TabsContent value="essenziale" className="mt-4 focus-visible:outline-none">
          <Essenziale />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Greeting({ compact = false }: { compact?: boolean }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Azienda Demo</p>
      <h2 className={cn("mt-1 font-semibold tracking-tight", compact ? "text-2xl" : "text-2xl sm:text-3xl")}>Buongiorno Andrea</h2>
      <p className="mt-1 text-sm text-muted-foreground">Venerdì 4 dicembre</p>
    </div>
  );
}

function SectionHeading({ children, description }: { children: string; description?: string }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div>
        <h3 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <span className="h-5 w-1 rounded-full bg-accent" aria-hidden="true" />
          {children}
        </h3>
        {description ? <p className="ml-3 mt-1 text-xs text-muted-foreground">{description}</p> : null}
      </div>
    </div>
  );
}

function LightMetrics() {
  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-3" aria-label="Riepilogo dimostrativo">
      {METRICS.map((metric) => (
        <Card key={metric.label} className="relative min-w-0 overflow-hidden border-border/80 p-2.5 text-center shadow-sm sm:p-4">
          <span className={cn("mx-auto flex h-8 w-8 items-center justify-center rounded-lg sm:h-10 sm:w-10", toneClasses[metric.tone])}>
            <metric.icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </span>
          <p className="mt-2 min-h-8 text-[11px] font-medium leading-4 text-muted-foreground sm:min-h-0 sm:text-xs">{metric.label}</p>
          <p className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">{metric.value}</p>
          <span className={cn("absolute inset-x-0 bottom-0 h-1", metric.tone === "accent" ? "bg-accent/60" : metric.tone === "working" ? "bg-stage-working/40" : "bg-stage-ready/40")} aria-hidden="true" />
        </Card>
      ))}
    </div>
  );
}

function DarkMetrics() {
  return (
    <Card className="relative overflow-hidden border-primary bg-primary p-3 text-primary-foreground shadow-md sm:p-5">
      <div className="absolute -bottom-16 -right-10 h-44 w-44 rounded-full bg-accent/10" aria-hidden="true" />
      <div className="relative grid grid-cols-4 divide-x divide-primary-foreground/15">
        {METRICS.map((metric) => (
          <div key={metric.label} className="min-w-0 px-1 text-center sm:px-3">
            <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-primary-foreground/10 sm:h-10 sm:w-10">
              <metric.icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </span>
            <p className="mx-auto mt-2 min-h-8 max-w-24 text-[11px] leading-4 text-primary-foreground/75 sm:min-h-0 sm:text-xs">{metric.label}</p>
            <p className="mt-1 text-2xl font-semibold sm:text-3xl">{metric.value}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

function TaskGrid({ spacious = false }: { spacious?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
      {TASKS.map((task) => (
        <Card key={task.title} className={cn("group relative min-w-0 overflow-hidden border-border/80 shadow-sm", spacious ? "p-3.5 sm:p-5" : "p-3 sm:p-4")}>
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary sm:h-10 sm:w-10">
              <task.icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </div>
          <h4 className="mt-3 text-sm font-semibold leading-tight sm:text-base">{task.title}</h4>
          {task.status ? (
            <Badge variant="secondary" className="mt-2 max-w-full gap-1.5 bg-stage-ready/10 px-2 text-[10px] font-medium text-foreground hover:bg-stage-ready/10 sm:text-xs">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-stage-ready" aria-hidden="true" />
              <span className="truncate">{task.status}</span>
            </Badge>
          ) : (
            <p className="mt-1 text-xs leading-4 text-muted-foreground sm:text-sm">{task.detail}</p>
          )}
          <span className="absolute -bottom-8 -right-8 h-20 w-20 rounded-full bg-accent/5" aria-hidden="true" />
        </Card>
      ))}
    </div>
  );
}

function PriorityList() {
  return (
    <div className="space-y-2.5">
      {TASKS.map((task) => (
        <Card key={task.title} className="flex items-center gap-3 border-border/80 p-3 shadow-sm sm:p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-primary">
            <task.icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-semibold sm:text-base">{task.title}</h4>
            <p className="truncate text-xs text-muted-foreground sm:text-sm">{task.status ?? task.detail}</p>
          </div>
          {task.count ? <Badge className="h-7 min-w-7 justify-center rounded-lg bg-accent/15 px-2 text-sm text-accent-foreground hover:bg-accent/15">{task.count}</Badge> : null}
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Card>
      ))}
    </div>
  );
}

function Attention({ rows = true }: { rows?: boolean }) {
  return (
    <Card className="border-destructive/25 bg-destructive/5 p-3.5 shadow-sm sm:p-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <CircleAlert className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-base font-semibold text-destructive">Attenzione</h3>
          <p className="text-xs text-muted-foreground">Azioni che richiedono la tua verifica.</p>
        </div>
      </div>
      <div className={cn("mt-3", rows ? "overflow-hidden rounded-lg border border-destructive/10 bg-card" : "grid gap-2 sm:grid-cols-2")}>
        {ALERTS.map((alert, index) => (
          <div key={alert.title} className={cn("flex items-center gap-3 px-3 py-2.5", rows && index > 0 && "border-t border-destructive/10", !rows && "rounded-lg border border-destructive/15 bg-card")}>
            <alert.icon className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-xs font-medium sm:text-sm">{alert.title}</p>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
        ))}
      </div>
    </Card>
  );
}

function AreaGrid({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn("grid gap-2.5", compact ? "grid-cols-4" : "grid-cols-2")}>
      {AREAS.map((area) => (
        <Card key={area.title} className={cn("min-w-0 border-border/80 shadow-sm", compact ? "p-2.5 text-center sm:p-4" : "p-3.5 sm:p-4")}>
          {compact ? (
            <>
              <area.icon className="mx-auto h-5 w-5 text-primary sm:h-6 sm:w-6" aria-hidden="true" />
              <h4 className="mt-2 truncate text-[11px] font-semibold sm:text-sm">{area.title}</h4>
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary"><area.icon className="h-5 w-5" aria-hidden="true" /></span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </div>
              <h4 className="mt-3 text-sm font-semibold sm:text-base">{area.title}</h4>
              <p className="mt-1 text-xs leading-4 text-muted-foreground">{area.detail}</p>
            </>
          )}
        </Card>
      ))}
    </div>
  );
}

function Operativa() {
  return (
    <div className="space-y-5" data-mockup-variant="operativa">
      <Greeting />
      <LightMetrics />
      <section className="space-y-3">
        <SectionHeading>Da fare subito</SectionHeading>
        <TaskGrid />
      </section>
      <Attention />
      <section className="space-y-3">
        <SectionHeading>Aree</SectionHeading>
        <AreaGrid />
      </section>
    </div>
  );
}

function Priorita() {
  return (
    <div className="space-y-5" data-mockup-variant="priorita">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight">Panoramica</h2>
        <p className="mt-1 text-sm text-muted-foreground">Ecco cosa richiede attenzione oggi.</p>
      </div>
      <DarkMetrics />
      <section className="space-y-3">
        <SectionHeading>Priorità di oggi</SectionHeading>
        <PriorityList />
      </section>
      <section className="space-y-3">
        <SectionHeading>Avvisi</SectionHeading>
        <div className="grid grid-cols-3 gap-2">
          {[
            { value: "1 DDT", label: "da abbinare", icon: FileText },
            { value: "1 ordine", label: "da controllare", icon: CircleAlert },
            { value: "2 notifiche", label: "B2B", icon: Bell },
          ].map((alert) => (
            <Card key={alert.value} className="min-w-0 border-destructive/20 bg-destructive/5 p-2.5 text-center shadow-sm sm:flex sm:items-center sm:gap-3 sm:p-3 sm:text-left">
              <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-destructive/10 text-destructive sm:mx-0"><alert.icon className="h-4 w-4" aria-hidden="true" /></span>
              <div className="mt-2 min-w-0 sm:mt-0">
                <p className="truncate text-xs font-semibold sm:text-sm">{alert.value}</p>
                <p className="truncate text-[11px] text-muted-foreground sm:text-xs">{alert.label}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <SectionHeading>Scorciatoie</SectionHeading>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {[
            { title: "Lista della spesa", icon: ListChecks },
            { title: "Clienti", icon: Users },
            { title: "Fornitori", icon: Warehouse },
            { title: "Prodotti", icon: Building2 },
            { title: "Impostazioni", icon: Settings },
          ].map((item) => (
            <Card key={item.title} className="flex min-h-24 min-w-0 flex-col items-center justify-center border-border/80 p-2 text-center shadow-sm">
              <item.icon className="h-5 w-5 text-primary" aria-hidden="true" />
              <p className="mt-2 text-[11px] font-semibold leading-4 sm:text-xs">{item.title}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

function Essenziale() {
  return (
    <div className="space-y-4" data-mockup-variant="essenziale">
      <Card className="relative overflow-hidden border-border/80 bg-secondary/60 p-5 shadow-sm sm:p-6">
        <div className="absolute -right-12 -top-16 h-52 w-52 rounded-full bg-accent/15" aria-hidden="true" />
        <div className="absolute -bottom-20 right-16 h-44 w-44 rounded-full bg-stage-working/5" aria-hidden="true" />
        <div className="relative flex items-center justify-between gap-4">
          <div>
            <Greeting compact />
            <Badge variant="secondary" className="mt-4 gap-1.5 bg-stage-ready/10 px-2.5 py-1 text-xs text-foreground hover:bg-stage-ready/10">
              <Check className="h-3.5 w-3.5 text-stage-ready" aria-hidden="true" />
              Sistema operativo
            </Badge>
          </div>
          <span className="hidden h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-background/70 text-primary shadow-sm min-[420px]:flex sm:h-28 sm:w-28">
            <LayoutGrid className="h-12 w-12 text-accent" strokeWidth={1.5} aria-hidden="true" />
          </span>
        </div>
      </Card>
      <TaskGrid spacious />
      <Card className="border-border/80 p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary"><Layers3 className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <h3 className="text-base font-semibold">Situazione ordini</h3>
            <p className="text-xs text-muted-foreground">Stato complessivo del lavoro di oggi.</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 divide-x divide-border">
          {METRICS.filter((_, index) => index !== 2).map((metric) => (
            <div key={metric.label} className="min-w-0 px-2 text-center">
              <metric.icon className="mx-auto h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <p className="mt-1.5 truncate text-[11px] text-muted-foreground sm:text-xs">{metric.label}</p>
              <p className="mt-1 text-2xl font-semibold">{metric.value}</p>
            </div>
          ))}
        </div>
      </Card>
      <Attention rows={false} />
      <section className="space-y-3">
        <SectionHeading description="Accesso rapido alle principali aree.">Vai a</SectionHeading>
        <AreaGrid compact />
      </section>
    </div>
  );
}
