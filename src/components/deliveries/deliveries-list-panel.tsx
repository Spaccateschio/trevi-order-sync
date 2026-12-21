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
  DELIVERY_FILTERS,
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

const toLocalDate = (day: string) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};
const fromLocalDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Elenco di sola lettura dei documenti ricevuti da Trevi Incassi per l'azienda fornitrice attiva. */
export function DeliveriesListPanel({ companyId }: { companyId: string }) {
  const [day, setDay] = useState(() => todayInRome());
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<DeliveryFilter>("tutti");
  const [pickerOpen, setPickerOpen] = useState(false);
  const read = useServerFn(getDeliveriesOfDay);

  const query = useQuery({
    queryKey: ["deliveries-of-day", companyId, day],
    queryFn: () => read({ data: { companyId, day } }),
  });

  const docs = useMemo(() => query.data ?? [], [query.data]);
  const counts = useMemo(() => deliveryCounts(docs), [docs]);
  const visible = useMemo(() => filterDeliveries(docs, search, filter), [docs, search, filter]);
  const isToday = day === todayInRome();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button type="button" variant="outline" size="icon" className="h-11 w-11 shrink-0" aria-label="Giorno precedente" onClick={() => setDay((d) => shiftDay(d, -1))}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" className="h-11 min-w-0 gap-2 px-3" aria-label={`Scegli data, giorno mostrato: ${dayLabel(day)}`}>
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
          <Button type="button" variant="outline" size="icon" className="h-11 w-11 shrink-0" aria-label="Giorno successivo" onClick={() => setDay((d) => shiftDay(d, 1))}>
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
        {isToday ? null : (
          <Button type="button" variant="ghost" className="h-11" onClick={() => setDay(todayInRome())}>Oggi</Button>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-2 sm:max-w-md">
        <Counter label="Totale" value={counts.total} />
        <Counter label="Consegnati" value={counts.delivered} />
        <Counter label="Non consegnati" value={counts.notDelivered} />
        <Counter label="Da controllare" value={counts.toReview} />
      </dl>

      <div className="space-y-2">
        <div className="relative sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cerca cliente o numero" aria-label="Cerca cliente o numero" className="h-11 pl-9" />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtra per stato">
          {DELIVERY_FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
              className={cn(
                "min-h-9 cursor-pointer rounded-full border px-3 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                filter === item.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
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

function Counter({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2">
      <dt className="min-w-0 truncate text-xs text-muted-foreground">{label}</dt>
      <dd className="text-base font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function DeliveryCard({ doc }: { doc: DeliveryDoc }) {
  const state = deliveryState(doc);
  const time = deliveryTime(doc.consegnaAt);
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-card p-3 shadow-xs" data-testid="delivery-card">
      <p className="truncate text-sm font-semibold" title={deliveryCustomer(doc)}>{deliveryCustomer(doc)}</p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm text-muted-foreground">
        <span className="truncate">{deliveryDocLabel(doc)}</span>
        {time ? (
          <span className="flex shrink-0 items-center gap-1 tabular-nums"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{time}</span>
        ) : null}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="flex min-w-0 flex-wrap gap-1.5">
          <Badge className={STATE_CLASS[state]}>{DELIVERY_STATE_LABEL[state]}</Badge>
          {needsReview(doc) ? <Badge className="border-transparent bg-muted text-muted-foreground">Da controllare</Badge> : null}
        </div>
        {doc.purchaseOrderId ? (
          <Link to="/vendite/ordini-clienti" search={{ ordine: doc.purchaseOrderId }} className="shrink-0 rounded-sm text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            Ordine
          </Link>
        ) : null}
      </div>
    </li>
  );
}
