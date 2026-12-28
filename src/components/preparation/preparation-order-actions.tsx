import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarIcon, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { canManagePreparationOrder, preparationTomorrow, type PreparationOrder, type PreparationDeliveryCommand } from "@/lib/preparation";
import { cancelPreparationOrder, getPreparationDestinations, updatePreparationDelivery } from "@/lib/preparation.functions";

type Mode = "menu" | "date" | "address" | "custom" | null;
export function PreparationOrderActions({ order, userId, onOpen }: { order: PreparationOrder; userId: string; onOpen: () => void }) {
  const [mode, setMode] = useState<Mode>(null);
  const [cancel, setCancel] = useState(false);
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(order.deliveryDate);
  const [from, setFrom] = useState(order.timeFrom?.slice(0, 5) ?? "");
  const [to, setTo] = useState(order.timeTo?.slice(0, 5) ?? "");
  const [calendar, setCalendar] = useState(false);
  const [address, setAddress] = useState("");
  const [postcode, setPostcode] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const cache = useQueryClient();
  const readDestinations = useServerFn(getPreparationDestinations);
  const update = useServerFn(updatePreparationDelivery);
  const remove = useServerFn(cancelPreparationOrder);
  const destinations = useQuery({ queryKey: ["preparation-destinations", userId, order.id], queryFn: () => readDestinations({ data: { orderId: order.id } }), enabled: mode === "address", staleTime: 0 });
  const refresh = async () => {
    await Promise.all(["preparation", "received-orders", "received-order-items", "received-order-extras", "purchase-orders", "customer-orders", "notifications", "home-day-summary"].map((key) => cache.invalidateQueries({ queryKey: [key] })));
  };
  const save = useMutation({
    mutationFn: (data: PreparationDeliveryCommand) => update({ data }),
    onSuccess: async (result) => {
      setMode(null);
      setError(null);
      await refresh();
      toast.success(result.changed ? "Consegna aggiornata. Cliente avvisato." : "La consegna è già così.");
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Consegna non aggiornata"),
  });
  const deletion = useMutation({
    mutationFn: () => remove({ data: { orderId: order.id, reason } }),
    onSuccess: async (result) => {
      setCancel(false);
      await refresh();
      toast.success(result.exportedAt ? "Ordine annullato. In Danea va cancellato a mano." : "Ordine annullato. Cliente avvisato.", { duration: 10000 });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Ordine non annullato"),
  });
  if (!canManagePreparationOrder(order)) return null;
  const busy = save.isPending || deletion.isPending;
  const chooseAddress = (value: PreparationDeliveryCommand["address"]) => save.mutate({ orderId: order.id, date: order.deliveryDate, timeFrom: order.timeFrom, timeTo: order.timeTo, address: value });
  const custom = () => {
    const old = order.deliveryOverride;
    setAddress(old?.address ?? ""); setPostcode(old?.postcode ?? ""); setCity(old?.city ?? ""); setProvince(old?.province ?? ""); setNote(old?.note ?? ""); setMode("custom");
  };
  const dateValue = date ? new Date(`${date}T12:00:00`) : undefined;
  const tomorrow = preparationTomorrow();
  const today = new Date(`${preparationTomorrow(new Date(Date.now() - 86400000))}T00:00:00`);
  return <>
    <div className="grid grid-cols-2 gap-2 border-t border-border bg-background px-2 py-1.5" data-testid={`order-actions-${order.id}`}>
      <Button variant="outline" className="h-11 min-w-0" aria-label={`Modifica ordine ${order.number}`} onClick={() => { setError(null); setDate(order.deliveryDate); setFrom(order.timeFrom?.slice(0,5) ?? ""); setTo(order.timeTo?.slice(0,5) ?? ""); setMode("menu"); }}><Pencil className="size-5" /></Button>
      <Button variant="outline" className="h-11 min-w-0 text-destructive" aria-label={`Annulla ordine ${order.number}`} onClick={() => { setError(null); setReason(""); setCancel(true); }}><X className="size-5" /></Button>
    </div>
    <Sheet open={mode !== null} onOpenChange={(open) => { if (!open && !busy) setMode(null); }}>
      <SheetContent side="bottom" className="mx-auto flex max-h-[90dvh] w-full max-w-[420px] flex-col gap-3 rounded-t-xl p-4">
        <SheetHeader>
          <SheetTitle>{mode === "menu" ? "Modifica ordine" : mode === "date" ? "Posticipa consegna" : "Cambia indirizzo di consegna"}</SheetTitle>
          <SheetDescription>{order.customer} · {order.number}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 space-y-3 overflow-y-auto">
          {mode === "menu" && <div className="grid gap-3">
            <Button variant="outline" className="h-12" onClick={() => setMode("date")}>Posticipa consegna</Button>
            <Button variant="outline" className="h-12" onClick={() => setMode("address")}>Cambia indirizzo di consegna</Button>
            <Button variant="outline" className="h-12" onClick={() => { setMode(null); onOpen(); }}>Modifica prodotti</Button>
          </div>}
          {mode === "date" && <>
            <Button variant="outline" className="h-11 w-full" onClick={() => setDate(tomorrow)}>Domani</Button>
            <Label>Giorno di consegna</Label>
            <Popover open={calendar} onOpenChange={setCalendar}>
              <PopoverTrigger asChild><Button variant="outline" className="h-11 w-full justify-start" aria-label="Scegli giorno di consegna"><CalendarIcon />{dateValue ? format(dateValue, "dd MMMM yyyy", { locale: it }) : "Scegli un giorno"}</Button></PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="center"><Calendar mode="single" locale={it} selected={dateValue} onSelect={(day) => { if (day) { setDate(format(day, "yyyy-MM-dd")); setCalendar(false); } }} disabled={{ before: today }} className="p-3 pointer-events-auto" /></PopoverContent>
            </Popover>
            <div className="grid grid-cols-2 gap-3"><label className="space-y-1 text-sm">Dalle<Input type="time" aria-label="Orario dalle" value={from} onChange={(e) => setFrom(e.target.value)} className="h-11" /></label><label className="space-y-1 text-sm">Alle<Input type="time" aria-label="Orario alle" value={to} onChange={(e) => setTo(e.target.value)} className="h-11" /></label></div>
          </>}
          {mode === "address" && <>
            <p className="text-sm">Scegli una destinazione già salvata del cliente.</p>
            {destinations.isPending && <p role="status">Caricamento destinazioni…</p>}
            {destinations.isError && <div role="alert"><p>Destinazioni non disponibili.</p><Button variant="outline" onClick={() => void destinations.refetch()}>Riprova</Button></div>}
            {destinations.data?.map((d) => <Button key={d.id} variant="outline" disabled={busy} className="h-auto min-h-11 w-full flex-col items-start whitespace-normal text-left" onClick={() => chooseAddress({ kind: "destinazione", destinationId: d.id })}><span className="font-semibold">{d.label}</span><span className="text-xs text-muted-foreground">{d.address || "Sede del cliente"}</span></Button>)}
            {destinations.data?.length === 0 && <p className="text-sm text-muted-foreground">Nessuna destinazione salvata.</p>}
            <Button variant="outline" disabled={busy} className="h-11 w-full" onClick={() => chooseAddress({ kind: "originale" })}>Indirizzo originale dell'ordine</Button>
            <Button variant="outline" disabled={busy} className="h-11 w-full text-xs" onClick={custom}>Altro indirizzo solo per quest'ordine</Button>
          </>}
          {mode === "custom" && <>
            <p className="text-sm font-medium">Indirizzo solo per quest'ordine</p>
            <label className="block space-y-1 text-sm">Via<Input aria-label="Via" value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} /></label>
            <div className="grid grid-cols-[90px_minmax(0,1fr)] gap-2"><label className="space-y-1 text-sm">CAP<Input aria-label="CAP" inputMode="numeric" value={postcode} maxLength={5} onChange={(e) => setPostcode(e.target.value)} /></label><label className="space-y-1 text-sm">Città<Input aria-label="Città" value={city} maxLength={100} onChange={(e) => setCity(e.target.value)} /></label></div>
            <label className="block space-y-1 text-sm">Provincia<Input aria-label="Provincia" value={province} maxLength={2} onChange={(e) => setProvince(e.target.value.toUpperCase())} /></label>
            <label className="block space-y-1 text-sm">Nota<Textarea aria-label="Nota indirizzo" value={note} maxLength={500} rows={2} onChange={(e) => setNote(e.target.value)} /></label>
          </>}
          {mode !== "menu" && order.exportedAt && <p className="rounded-md border border-warning bg-warning/10 p-2 text-xs font-medium">Già scaricato in Danea: cambiando la consegna diventerà «Da riscaricare». Il numero resta lo stesso.</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        {mode !== "menu" && <div className="grid shrink-0 grid-cols-2 gap-2 border-t pt-3">
          <Button variant="outline" className="h-11" disabled={busy} onClick={() => { setError(null); setMode(mode === "custom" ? "address" : "menu"); }}>Indietro</Button>
          {(mode === "date" || mode === "custom") ? <Button className="h-11" disabled={busy || (mode === "date" ? !date : !address.trim() || !/^\d{5}$/.test(postcode) || !city.trim() || !/^[a-z]{2}$/i.test(province))} onClick={() => mode === "date" ? save.mutate({ orderId: order.id, date, timeFrom: from || null, timeTo: to || null, address: null }) : chooseAddress({ kind: "solo_ordine", address, postcode, city, province, note })}>{busy ? "Salvataggio…" : "Conferma"}</Button> : <Button variant="outline" className="h-11" disabled={busy} onClick={() => setMode(null)}>Chiudi</Button>}
        </div>}
      </SheetContent>
    </Sheet>
    <Dialog open={cancel} onOpenChange={(open) => { if (!busy) setCancel(open); }}>
      <DialogContent className="max-w-[420px]">
        <DialogHeader><DialogTitle>Annullare l'ordine?</DialogTitle><DialogDescription>{order.customer} · {order.number}. Il cliente riceverà una notifica.</DialogDescription></DialogHeader>
        {order.exportedAt && <p className="rounded-md border border-warning bg-warning/10 p-2 text-sm font-medium">Scaricato in Danea: in Danea va cancellato a mano.</p>}
        <label className="space-y-2 text-sm">Motivo dell'annullamento<Textarea aria-label="Motivo dell'annullamento" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter className="grid grid-cols-2 gap-2"><Button variant="outline" className="h-11" disabled={busy} onClick={() => setCancel(false)}>Non annullare</Button><Button variant="destructive" className="h-11" disabled={busy || !reason.trim()} onClick={() => deletion.mutate()}>Annulla ordine</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
