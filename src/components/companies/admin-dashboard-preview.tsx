import { useState } from "react";
import { Bell, Building2, ClipboardList, Eye, FileText, LayoutGrid, Package, ShoppingCart, Truck, Wallet, type LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ALL,
  ORDER_STATE_LABEL,
  PREVIEW_COMPANIES,
  PREVIEW_DOCUMENTS,
  PREVIEW_LISTS,
  PREVIEW_NOTICES,
  PREVIEW_ORDERS,
  balanceTotals,
  byCompany,
  companyOverview,
  mergedNotices,
  mergedOrders,
  unreadCount,
  type CompanyFilter,
  type OrderState,
  type PreviewCompany,
} from "@/lib/admin-dashboard-preview";
import { cn } from "@/lib/utils";

const EURO = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const TONE_DOT: Record<PreviewCompany["tone"], string> = { 1: "bg-chart-1", 2: "bg-chart-2", 3: "bg-chart-3" };
const TONE_BAR: Record<PreviewCompany["tone"], string> = { 1: "border-l-chart-1", 2: "border-l-chart-2", 3: "border-l-chart-3" };
const STATE_CLASS: Record<OrderState, string> = {
  da_inviare: "bg-warning/20 text-warning-foreground",
  inviato: "bg-primary/15 text-foreground",
  in_consegna: "bg-accent text-accent-foreground",
  consegnato: "bg-success/15 text-success",
};
const ENTER = "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300";

const companyOf = (id: string) => PREVIEW_COMPANIES.find((company) => company.id === id);
const dayLabel = (daysAgo: number) => (daysAgo === 0 ? "Oggi" : daysAgo === 1 ? "Ieri" : `${daysAgo} giorni fa`);
const timeLabel = (minutes: number) => (minutes < 60 ? `${minutes} min fa` : minutes < 1440 ? `${Math.round(minutes / 60)} h fa` : dayLabel(Math.round(minutes / 1440)));

function CompanyTag({ companyId }: { companyId: string }) {
  const company = companyOf(companyId);
  if (!company) return null;
  return <span className="inline-flex min-w-0 items-center gap-1 text-[11px] font-medium text-muted-foreground"><span className={cn("size-2 shrink-0 rounded-full", TONE_DOT[company.tone])} aria-hidden="true" /><span className="truncate">{company.short}</span></span>;
}

function Stat({ label, value, icon: Icon, delay }: { label: string; value: string; icon: LucideIcon; delay: number }) {
  return (
    <div className={cn("flex min-w-0 flex-col items-center rounded-xl border bg-card px-1.5 py-2 text-center shadow-xs", ENTER)} style={{ animationDelay: `${delay}ms` }}>
      <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary"><Icon className="size-4" aria-hidden="true" /></span>
      <span className="mt-1 w-full truncate text-[11px] font-medium text-muted-foreground">{label}</span>
      <span className="w-full truncate font-display text-lg font-bold leading-6 tabular-nums">{value}</span>
    </div>
  );
}

function CompanyFilterChips({ value, onChange }: { value: CompanyFilter; onChange: (next: CompanyFilter) => void }) {
  const options = [{ id: ALL, label: "Tutte", tone: null as PreviewCompany["tone"] | null }, ...PREVIEW_COMPANIES.map((company) => ({ id: company.id, label: company.short, tone: company.tone }))];
  return (
    <div role="group" aria-label="Filtra per azienda" className="flex flex-wrap gap-1">
      {options.map((option) => (
        <button key={option.id} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)} className={cn("inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring", value === option.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
          {option.tone ? <span className={cn("size-2 rounded-full", TONE_DOT[option.tone])} aria-hidden="true" /> : null}{option.label}
        </button>
      ))}
    </div>
  );
}

/** Bozza isolata: solo presentazione e filtri locali. Nessun comando modifica dati o avvisi. */
export function AdminDashboardPreview() {
  const [filter, setFilter] = useState<CompanyFilter>(ALL);
  const [tab, setTab] = useState("riepilogo");
  const unread = unreadCount(PREVIEW_NOTICES);
  const orders = mergedOrders(PREVIEW_ORDERS, filter);
  const documents = byCompany(PREVIEW_DOCUMENTS, filter).sort((a, b) => a.daysAgo - b.daysAgo);
  const balance = balanceTotals(PREVIEW_DOCUMENTS, PREVIEW_COMPANIES);
  const shownBalance = filter === ALL ? balance.toPay : balance.rows.find((row) => row.companyId === filter)?.toPay ?? 0;
  const shownNotices = mergedNotices(PREVIEW_NOTICES, filter);
  const overviews = PREVIEW_COMPANIES.map((company) => ({ company, ...companyOverview(company.id, PREVIEW_LISTS, PREVIEW_ORDERS) }));
  const openOrders = overviews.reduce((sum, row) => sum + row.openOrders, 0);
  const deliveries = overviews.reduce((sum, row) => sum + row.deliveriesToday, 0);
  const openLists = overviews.filter((row) => row.openList).length;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-3">
      <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">Bozza · dati di esempio</Badge><Badge variant="secondary"><Eye className="size-3" aria-hidden="true" />Sola lettura</Badge></div>

      <section className="relative overflow-hidden rounded-2xl bg-sidebar p-4 text-sidebar-foreground shadow-md" aria-labelledby="admin-preview-title">
        <div className="absolute -right-12 -top-16 size-40 rounded-full bg-sidebar-primary/20" aria-hidden="true" />
        <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-sidebar-primary"><LayoutGrid className="size-3.5" aria-hidden="true" />Vista unica</p>
            <h2 id="admin-preview-title" className="mt-1 truncate font-display text-xl font-bold">Tutte le aziende</h2>
            <p className="mt-1 text-xs text-sidebar-foreground/70">{PREVIEW_COMPANIES.length} aziende · nessuna modifica da qui</p>
          </div>
          <Button variant="ghost" size="icon" aria-label={`Apri avvisi: ${unread} da leggere`} onClick={() => setTab("avvisi")} className="relative text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground">
            <Bell className={cn("size-5", unread > 0 && "header-bell-motion")} aria-hidden="true" />
            {unread > 0 ? <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">{unread}</span> : null}
          </Button>
        </div>
      </section>

      <Tabs value={tab} onValueChange={setTab} className="space-y-3">
        <TabsList className="grid h-auto w-full grid-cols-4">
          <TabsTrigger value="riepilogo" className="px-1 text-[11px] sm:text-sm">Riepilogo</TabsTrigger>
          <TabsTrigger value="ordini" className="px-1 text-[11px] sm:text-sm">Ordini</TabsTrigger>
          <TabsTrigger value="saldo" className="px-1 text-[11px] sm:text-sm">Saldo</TabsTrigger>
          <TabsTrigger value="avvisi" className="px-1 text-[11px] sm:text-sm">Avvisi{unread > 0 ? ` (${unread})` : ""}</TabsTrigger>
        </TabsList>

        <TabsContent value="riepilogo" className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Liste aperte" value={String(openLists)} icon={ShoppingCart} delay={0} />
            <Stat label="Ordini aperti" value={String(openOrders)} icon={Package} delay={60} />
            <Stat label="Consegne oggi" value={String(deliveries)} icon={Truck} delay={120} />
            <Stat label="Da pagare" value={EURO.format(balance.toPay)} icon={Wallet} delay={180} />
          </div>
          <ul aria-label="Riepilogo delle aziende" className="space-y-2">
            {overviews.map((row, index) => (
              <li key={row.company.id} className={cn("rounded-xl border border-l-4 bg-card p-3 shadow-xs", TONE_BAR[row.company.tone], ENTER)} style={{ animationDelay: `${200 + index * 70}ms` }}>
                <p className="flex items-center gap-1.5 text-sm font-semibold"><Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="truncate">{row.company.name}</span></p>
                <div className="mt-2 grid grid-cols-3 gap-1 text-center text-[11px]">
                  <span className="rounded-md bg-muted px-1 py-1"><span className="block text-muted-foreground">Lista</span><span className="block font-semibold">{row.openList ? `${row.toOrder} da ordinare` : "Nessuna"}</span></span>
                  <span className="rounded-md bg-muted px-1 py-1"><span className="block text-muted-foreground">Ordini aperti</span><span className="block font-semibold tabular-nums">{row.openOrders}</span></span>
                  <span className="rounded-md bg-muted px-1 py-1"><span className="block text-muted-foreground">Consegne oggi</span><span className="block font-semibold tabular-nums">{row.deliveriesToday}</span></span>
                </div>
              </li>
            ))}
          </ul>
          <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"><ClipboardList className="size-4 shrink-0" aria-hidden="true" />Lista della Spesa e Inventario restano separati dentro ogni azienda.</p>
        </TabsContent>

        <TabsContent value="ordini" className="space-y-2">
          <CompanyFilterChips value={filter} onChange={setFilter} />
          <ul aria-label="Ordini fornitore di tutte le aziende" className="divide-y rounded-xl border bg-card shadow-xs">
            {orders.map((order, index) => (
              <li key={order.id} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2", ENTER)} style={{ animationDelay: `${index * 40}ms` }}>
                <span className="min-w-0"><span className="block truncate text-sm font-medium">{order.number} · {order.supplier}</span><span className="flex min-w-0 items-center gap-2"><CompanyTag companyId={order.companyId} /><span className="truncate text-[11px] text-muted-foreground">Consegna {order.delivery} · {order.products} prodotti</span></span></span>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", STATE_CLASS[order.state])}>{ORDER_STATE_LABEL[order.state]}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground">Un elenco unico, senza importi e senza azioni sugli ordini.</p>
        </TabsContent>

        <TabsContent value="saldo" className="space-y-2">
          <CompanyFilterChips value={filter} onChange={setFilter} />
          <div className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-primary px-4 py-3 text-primary-foreground shadow-xs", ENTER)}>
            <span className="min-w-0"><span className="block text-xs opacity-80">{filter === ALL ? "Da pagare · tutte le aziende" : `Da pagare · ${companyOf(filter)?.name ?? ""}`}</span><span className="block font-display text-2xl font-bold tabular-nums">{EURO.format(shownBalance)}</span></span><Wallet className="size-7 shrink-0 opacity-80" aria-hidden="true" />
          </div>
          {filter === ALL ? <ul aria-label="Saldo per azienda" className="grid gap-2 sm:grid-cols-3">{balance.rows.map((row) => {
            const company = companyOf(row.companyId);
            return company ? <li key={row.companyId}><button type="button" onClick={() => setFilter(row.companyId)} className={cn("w-full cursor-pointer rounded-xl border border-l-4 bg-card p-2.5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring", TONE_BAR[company.tone])}><span className="block truncate text-xs font-medium">{company.name}</span><span className="block font-semibold tabular-nums">{EURO.format(row.toPay)}</span><span className="block text-[11px] text-muted-foreground">{row.documents} documenti</span></button></li> : null;
          })}</ul> : null}
          <ul aria-label="Documenti di tutte le aziende" className="divide-y rounded-xl border bg-card shadow-xs">
            {documents.map((doc) => (
              <li key={doc.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2">
                <span className="min-w-0"><span className="flex items-center gap-1.5 text-sm font-medium"><FileText className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="truncate">{doc.kind} {doc.number} · {doc.supplier}</span></span><span className="flex min-w-0 items-center gap-2"><CompanyTag companyId={doc.companyId} /><span className="text-[11px] text-muted-foreground">{dayLabel(doc.daysAgo)}</span></span></span>
                <span className="shrink-0 text-right"><span className="block text-sm font-semibold tabular-nums">{EURO.format(doc.total)}</span><span className={cn("block text-[11px]", doc.residual > 0 ? "font-medium text-destructive" : "text-muted-foreground")}>{doc.residual > 0 ? `Da pagare ${EURO.format(doc.residual)}` : "Pagato"}</span></span>
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="avvisi" className="space-y-2">
          <CompanyFilterChips value={filter} onChange={setFilter} />
          <ul aria-label="Avvisi di tutte le aziende" className="divide-y rounded-xl border bg-card shadow-xs">
            {shownNotices.map((notice) => (
              <li key={notice.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2.5 px-3 py-2.5">
                <span className={cn("mt-1.5 size-2 rounded-full", notice.unread ? "bg-destructive" : "bg-transparent")} aria-hidden="true" />
                <span className="min-w-0"><span className={cn("block text-sm", notice.unread ? "font-semibold" : "text-muted-foreground")}>{notice.text}</span><span className="flex min-w-0 items-center gap-2"><CompanyTag companyId={notice.companyId} /><span className="text-[11px] text-muted-foreground">{timeLabel(notice.minutesAgo)}</span></span></span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground">Gli avvisi si leggono insieme; il nome dell’azienda è sempre visibile.</p>
        </TabsContent>
      </Tabs>
    </div>
  );
}
