import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Check, ChevronDown, ClipboardList, Search, ShoppingBasket, Truck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getCustomerRequests, type CustomerRequest, type CustomerRequestRow } from "@/lib/customer-orders.functions";
import {
  CUSTOMER_PILLS, CUSTOMER_STATE_LABELS, compareUrgency, customerOrderState, formatQuantity, hasAttention, lineVariation, matchesPill, pillCounts, romeTime,
  type CustomerOrderFacts, type CustomerOrderState, type CustomerPill,
} from "@/lib/customer-order-status";
import { todayInRome } from "@/lib/deliveries-list";
import { cn } from "@/lib/utils";

export type CustomerRequestsView = { day: string | null; search: string };

const PILL_LABELS: Record<CustomerPill, string> = { oggi: "Oggi", in_arrivo: "In arrivo", attenzione: "Attenzione", consegnati: "Consegnati", prossimi: "Prossimi" };
const STATE_STYLE: Record<CustomerOrderState, { chip: string; icon: string }> = {
  in_preparazione: { chip: "bg-stage-working/15", icon: "text-stage-working" },
  in_arrivo: { chip: "bg-warning/25", icon: "text-warning" },
  consegnato: { chip: "bg-success/15", icon: "text-success" },
};

const factsOf = (r: CustomerRequest): CustomerOrderFacts => ({
  status: r.status, deliveryDate: r.deliveryDate, readyAt: r.readyAt, preparedAt: r.preparedAt, inCaricoAt: r.inCaricoAt,
  consegnaStato: r.consegnaStato, consegnaAt: r.consegnaAt,
  lines: r.rows.filter((row) => row.state !== null).map((row) => ({ itemId: row.id, requested: row.requested, prepared: row.prepared, unitCode: row.preparedUnit, state: row.state ?? "pending" })),
});
const shortDay = (day: string) => new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(`${day}T00:00:00Z`));

/** Title-row controls: chosen day, search and the way to the existing operational list. Presentation state only. */
export function CustomerRequestsActions({ view, onChange, onManage }: { view: CustomerRequestsView; onChange: (view: CustomerRequestsView) => void; onManage: () => void }) {
  return (
    <div className="flex min-w-0 items-center gap-1">
      <Input type="date" aria-label="Giorno" value={view.day ?? todayInRome()} onChange={(e) => onChange({ ...view, day: e.target.value || null })} className="h-7 w-[7.5rem] px-1.5 text-xs" />
      <Popover>
        <PopoverTrigger asChild>
          <Button variant={view.search ? "secondary" : "ghost"} size="icon" className="size-7 shrink-0" aria-label="Cerca"><Search className="size-4" /></Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64 p-2">
          <Input autoFocus type="search" aria-label="Cerca fornitore, prodotto o numero" placeholder="Fornitore, prodotto o numero" value={view.search} onChange={(e) => onChange({ ...view, search: e.target.value })} className="h-8 text-xs" />
        </PopoverContent>
      </Popover>
      <Button variant="ghost" size="icon" className="size-7 shrink-0" aria-label="Gestione ordini" title="Gestione ordini" onClick={onManage}><ClipboardList className="size-4" /></Button>
    </div>
  );
}

function StateIcon({ state, className }: { state: CustomerOrderState; className?: string }) {
  if (state === "in_preparazione") return <ShoppingBasket className={className} aria-hidden="true" />;
  if (state === "in_arrivo") return <Truck className={className} aria-hidden="true" />;
  return (
    <span className="relative inline-flex" aria-hidden="true">
      <Truck className={className} />
      <Check className="absolute -right-1 -top-1 size-2.5 rounded-full bg-success text-success-foreground" strokeWidth={4} />
    </span>
  );
}

function stateText(r: CustomerRequest, state: CustomerOrderState): string {
  if (state === "consegnato") { const at = romeTime(r.consegnaAt); return at ? `Consegnato alle ${at}` : "Consegnato"; }
  if (state === "in_arrivo") { const at = romeTime(r.inCaricoAt); return at ? `In consegna dalle ${at}` : "In arrivo"; }
  return CUSTOMER_STATE_LABELS[state];
}

function RequestRow({ row, afterDelivery }: { row: CustomerRequestRow; afterDelivery: boolean }) {
  const variation = row.state ? lineVariation({ state: row.state, requested: row.requested, prepared: row.prepared }) : null;
  if (afterDelivery && row.delivered) {
    return (
      <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 py-1">
        <span className="min-w-0 truncate">{row.name}</span>
        <span className="text-right text-muted-foreground">Ordinato {formatQuantity(row.ordered, row.unit)} · consegnato {row.delivered.qty == null ? "da verificare" : formatQuantity(row.delivered.qty, row.delivered.unit)}</span>
      </li>
    );
  }
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 py-1">
      <span className={cn("min-w-0 truncate", variation === "non_disponibile" && "text-muted-foreground line-through")}>{row.name}</span>
      <span className="text-right">
        <span className={cn(variation === "non_disponibile" && "text-muted-foreground line-through")}>{formatQuantity(row.ordered, row.unit)}</span>
        {variation === "non_disponibile" ? <span className="ml-1.5 font-medium text-foreground">Non disponibile</span> : null}
        {variation === "quantita" ? <span className="ml-1.5 font-medium text-foreground">Quantità: {formatQuantity(row.prepared, row.preparedUnit ?? row.unit)}</span> : null}
      </span>
    </li>
  );
}

function RequestCard({ request, day, open, onToggle }: { request: CustomerRequest; day: string; open: boolean; onToggle: () => void }) {
  const facts = factsOf(request);
  const state = customerOrderState(facts);
  const style = STATE_STYLE[state];
  const attention = hasAttention(facts);
  const afterDelivery = state === "consegnato" && request.hasDeliveredLines;
  const panelId = `richiesta-${request.orderId}`;
  return (
    <article className="rounded-lg border border-border bg-card text-xs text-card-foreground" data-testid="richiesta-card">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={panelId} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 rounded-lg px-3 py-2 text-left outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
        <span className="min-w-0 truncate text-[13px] font-semibold">{request.supplierName}</span>
        <span className="flex items-center gap-1.5">
          {attention ? <span className="rounded-full bg-warning px-1.5 py-0.5 text-[11px] font-semibold text-warning-foreground">Attenzione</span> : null}
          <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
        </span>
        <span className={cn("inline-flex min-w-0 items-center gap-1.5 justify-self-start rounded-full px-2 py-0.5", style.chip)}>
          <StateIcon state={state} className={cn("size-3.5 shrink-0", style.icon)} />
          <span className="truncate font-medium">{stateText(request, state)}</span>
        </span>
        <span className="text-right text-muted-foreground">{request.deliveryDate && request.deliveryDate !== day ? `${shortDay(request.deliveryDate)} · ` : ""}{request.number}</span>
      </button>
      {open ? (
        <div id={panelId} className="border-t border-border px-3 py-1.5">
          {request.consegnaStato === "non_consegnato" ? <p className="py-1 font-medium">Consegna non riuscita</p> : null}
          {request.rows.length ? <ul className="divide-y divide-border">{request.rows.map((row) => <RequestRow key={row.id} row={row} afterDelivery={afterDelivery} />)}</ul> : <p className="py-1 text-muted-foreground">Nessuna riga.</p>}
        </div>
      ) : null}
    </article>
  );
}

/** «Le mie richieste»: read-only view of the customer's own orders. Never writes, sends or notifies. */
export function CustomerRequestsPanel({ companyId, view }: { companyId: string; view: CustomerRequestsView }) {
  const read = useServerFn(getCustomerRequests);
  const query = useQuery({ queryKey: ["customer-requests", companyId], queryFn: () => read({ data: { companyId } }), staleTime: 30_000 });
  const [pill, setPill] = useState<CustomerPill>("oggi");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const today = query.data?.today ?? todayInRome();
  const day = view.day ?? today;
  const entries = useMemo(() => (query.data?.requests ?? []).map((request) => ({ request, facts: factsOf(request) })), [query.data]);
  // Counts use every order of the day: the search text narrows only the list below.
  const counts = useMemo(() => pillCounts(entries.map((e) => e.facts), day, today), [entries, day, today]);
  const needle = view.search.trim().toLocaleLowerCase("it");
  const visible = entries
    .filter(({ facts }) => matchesPill(facts, pill, day, today))
    .filter(({ request }) => !needle || [request.supplierName, request.number, ...request.rows.map((r) => r.name)].some((text) => text.toLocaleLowerCase("it").includes(needle)))
    .sort((a, b) => compareUrgency(a.facts, b.facts, day) || a.request.supplierName.localeCompare(b.request.supplierName, "it") || a.request.number.localeCompare(b.request.number));
  const toggle = (id: string) => setOpenIds((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  return (
    <div className="space-y-1.5">
      <div role="tablist" aria-label="Filtri richieste" className="-mx-1 -mt-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
        {CUSTOMER_PILLS.map((key) => (
          <button key={key} type="button" role="tab" aria-selected={pill === key} onClick={() => setPill(key)}
            className={cn("inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium outline-hidden transition-colors focus-visible:ring-3 focus-visible:ring-ring",
              pill === key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-accent hover:text-accent-foreground")}>
            {key === "oggi" && day !== today ? shortDay(day) : PILL_LABELS[key]}
            <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", pill === key ? "bg-primary-foreground/20" : key === "attenzione" && counts[key] > 0 ? "bg-warning text-warning-foreground" : "bg-muted text-muted-foreground")}>{query.isSuccess ? counts[key] : "–"}</span>
          </button>
        ))}
      </div>
      {query.isLoading ? <p className="text-xs text-muted-foreground">Caricamento…</p> : null}
      {query.isError ? (
        <div className="flex items-center gap-2 text-xs">
          <p className="text-destructive">Non riesco a leggere le richieste.</p>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => query.refetch()}>Riprova</Button>
        </div>
      ) : null}
      {query.isSuccess && visible.length === 0 ? <p className="text-xs text-muted-foreground">{needle ? "Nessuna richiesta corrisponde alla ricerca." : "Nessuna richiesta qui."}</p> : null}
      <div className="grid items-start gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {visible.map(({ request }) => <RequestCard key={request.orderId} request={request} day={day} open={openIds.has(request.orderId)} onToggle={() => toggle(request.orderId)} />)}
      </div>
    </div>
  );
}
