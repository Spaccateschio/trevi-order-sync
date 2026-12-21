import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Search } from "lucide-react";
import { it } from "date-fns/locale";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  DELIVERY_STATE_LABEL,
  dayLabel,
  deliveryCounts,
  deliveryCustomer,
  deliveryDocLabel,
  deliveryState,
  deliveryTime,
  filterDeliveries,
  needsReview,
  shiftDay,
  todayInRome,
  type DeliveryDoc,
  type DeliveryFilter,
  type DeliveryState,
} from "@/lib/deliveries-list";
import { getDeliveriesOfDay } from "@/lib/deliveries-list.functions";

const STATE_CLASS: Record<DeliveryState, string> = {
  preparato: "border-transparent bg-primary text-primary-foreground",
  in_carico: "border-transparent bg-warning text-warning-foreground",
  consegnato: "border-transparent bg-success text-success-foreground",
  non_consegnato: "border-transparent bg-destructive text-destructive-foreground",
  ricevuto: "border-transparent bg-muted text-muted-foreground",
};

type PanelDeliveryFilter = DeliveryFilter | "da_controllare";

const PANEL_DELIVERY_FILTERS: readonly { key: PanelDeliveryFilter; label: string }[] = [
  { key: "tutti", label: "Tutti" },
  { key: "consegnati", label: "Consegnati" },
  { key: "non_consegnati", label: "Non consegnati" },
  { key: "in_carico", label: "In carico" },
  { key: "da_controllare", label: "Da controllare" },
];

const toLocalDate = (day: string) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};
const fromLocalDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Elenco di sola lettura dei documenti ricevuti da Trevi Incassi per l'azienda fornitrice attiva. */
export function DeliveriesListPanel({ companyId }: { companyId: string }) {
  const [day, setDay] = useState(() => todayInRome());
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PanelDeliveryFilter>("tutti");
  const [pickerOpen, setPickerOpen] = useState(false);
  const read = useServerFn(getDeliveriesOfDay);

  const query = useQuery({
    queryKey: ["deliveries-of-day", companyId, day],
    queryFn: () => read({ data: { companyId, day } }),
  });

  const docs = useMemo(() => query.data ?? [], [query.data]);
  const counts = useMemo(() => deliveryCounts(docs), [docs]);
  const inCarico = useMemo(() => docs.filter((doc) => deliveryState(doc) === "in_carico").length, [docs]);
  const visible = useMemo(() => {
    const candidates = filter === "da_controllare" ? docs.filter(needsReview) : docs;
    return filterDeliveries(candidates, search, filter === "da_controllare" ? "tutti" : filter);
  }, [docs, search, filter]);
  const countByFilter: Record<PanelDeliveryFilter, number> = {
    tutti: counts.total,
    consegnati: counts.delivered,
    non_consegnati: counts.notDelivered,
    in_carico: inCarico,
    da_controllare: counts.toReview,
  };
  const deliveredPercent = counts.total === 0 ? 0 : (counts.delivered / counts.total) * 100;
  const isToday = day === todayInRome();

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-1">
          <Button type="button" variant="outline" size="icon" className="h-10 w-10 shrink-0" aria-label="Giorno precedente" onClick={() => setDay((d) => shiftDay(d, -1))}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" className="h-10 min-w-0 flex-1 gap-2 px-2 sm:flex-none sm:px-3" aria-label={`Scegli data, giorno mostrato: ${dayLabel(day)}`}>
                <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate font-semibold first-letter:uppercase" data-testid="deliveries-day">{dayLabel(day)}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                locale={it}
                selected={toLocalDate(day)}
                defaultMonth={toLocalDate(day)}
                onSelect={(date) => {
                  if (date) setDay(fromLocalDate(date));
                  setPickerOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
          <Button type="button" variant="outline" size="icon" className="h-10 w-10 shrink-0" aria-label="Giorno successivo" onClick={() => setDay((d) => shiftDay(d, 1))}>
            <ChevronRight aria-hidden="true" />
          </Button>
          {isToday ? null : (
            <Button type="button" variant="ghost" className="h-10 shrink-0 px-2" onClick={() => setDay(todayInRome())}>Oggi</Button>
          )}
        </div>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cerca cliente o numero" aria-label="Cerca cliente o numero" className="h-10 pl-9" />
        </div>
      </div>

      <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto" role="group" aria-label="Filtra per stato">
        {PANEL_DELIVERY_FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={filter === item.key}
            onClick={() => setFilter(item.key)}
            className={cn(
              "flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border py-0 pl-3 pr-1.5 text-xs font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
              filter === item.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted",
            )}
          >
            {item.label}
            <span className={cn(
              "flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-semibold tabular-nums",
              filter === item.key ? "bg-primary-foreground text-primary" : "bg-muted text-foreground",
            )}>{countByFilter[item.key]}</span>
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Consegne completate" aria-valuemin={0} aria-valuemax={counts.total} aria-valuenow={counts.delivered}>
          <div className="h-full rounded-full bg-success" style={{ width: `${deliveredPercent}%` }} />
        </div>
        <p className="shrink-0 text-[11px] leading-4 text-muted-foreground">{counts.delivered} di {counts.total} consegnati</p>
      </div>

      {query.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
        </div>
      ) : query.isError ? (
        <div className="rounded-lg border border-border bg-card p-4 text-sm">
          <p className="text-muted-foreground">Non è stato possibile leggere le consegne di questo giorno.</p>
          <Button type="button" variant="outline" className="mt-3" onClick={() => void query.refetch()}>Riprova</Button>
        </div>
      ) : docs.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nessuna consegna in questo giorno.</p>
      ) : visible.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nessuna consegna corrisponde alla ricerca o al filtro.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Consegne del giorno">
          {visible.map((doc) => <DeliveryCard key={doc.id} doc={doc} />)}
        </ul>
      )}
    </div>
  );
}

function DeliveryCard({ doc }: { doc: DeliveryDoc }) {
  const state = deliveryState(doc);
  const time = deliveryTime(doc.consegnaAt);
  return (
    <li className="min-w-0 space-y-1.5 rounded-lg border border-border bg-card p-2.5 shadow-xs" data-testid="delivery-card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <p className="truncate text-sm font-semibold" title={deliveryCustomer(doc)}>{deliveryCustomer(doc)}</p>
        <div className="flex shrink-0 items-center gap-1">
          <Badge className={STATE_CLASS[state]}>{DELIVERY_STATE_LABEL[state]}</Badge>
          {needsReview(doc) ? <Badge className="border-transparent bg-muted text-muted-foreground">Da controllare</Badge> : null}
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-xs text-muted-foreground">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate">{deliveryDocLabel(doc)}</span>
          {time ? (
            <span className="flex shrink-0 items-center gap-1 tabular-nums"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{time}</span>
          ) : null}
        </div>
        {doc.purchaseOrderId ? (
          <Link to="/vendite/ordini-clienti" search={{ ordine: doc.purchaseOrderId }} className="shrink-0 rounded-sm text-xs font-semibold text-primary underline underline-offset-4 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            Ordine
          </Link>
        ) : null}
      </div>
    </li>
  );
}
