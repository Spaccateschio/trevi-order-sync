import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Inbox, MessageSquare, TriangleAlert, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

import { supabase } from "@/integrations/supabase/client";
import { OrderTimelineBar } from "@/components/purchase/order-timeline-bar";
import { PhoneOrderDocumentBlock, usePhoneOrderDocuments } from "@/components/purchase/phone-order-document";
import { isAutomaticPhoneOrderNote } from "@/components/purchase/phone-order-presentation";
import { orderPriceNote } from "@/lib/purchase";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { readSupplierOrder } from "@/lib/b2b-order-sharing";
import { isReceivedOrder } from "@/lib/received-orders";
import { HopperLight, useOrderItemHoppers } from "@/components/hoppers/hopper-light";
import { parsePreparationStage, PREPARATION_STAGE_LABEL, PREPARATION_STAGE_TONE } from "@/lib/preparation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { initialSellerFilter, matchesSellerFilter, SELLER_FILTER_LABELS, SELLER_FILTERS, sellerOrderTimeline, sortSellerOrders, type SellerOrderFilter } from "./received-order-presentation";
import { OrderItemDisplayMenu, useOrderItemDisplay } from "./order-item-display";

/** Separate from the operational panel: only SELECT and the read-only supplier check. */
export function SupplierOrderConsultation({ orderId, userId }: { orderId: string; userId: string }) {
  const [itemDisplay, setItemDisplay] = useOrderItemDisplay();
  const query = useQuery({
    queryKey: ['supplier-order-consultation', userId, orderId],
    retry: false,
    queryFn: () => readSupplierOrder(orderId, async id => {
      const { data, error } = await supabase.rpc('is_order_supplier', { _order_id: id });
      if (error) throw new Error('Consultazione non disponibile. Riprova più tardi.');
      return data === true;
    }, async id => {
      const { data: order, error } = await supabase.from('purchase_orders').select('id,number,status,delivery_date,delivery_time_from,delivery_time_to,delivery_address_text,supplier_notes,notes,danea_exported_at').eq('id', id).neq('status', 'bozza').maybeSingle();
      if (error) throw new Error('Consultazione non disponibile. Riprova più tardi.');
      if (!order) return null;
      const { data: items, error: itemsError } = await supabase.from('purchase_order_items').select('id,product_name,product_code,purchase_quantity,purchase_unit_code,notes').eq('order_id', id).order('created_at');
      if (itemsError) throw new Error('Consultazione non disponibile. Riprova più tardi.');
      return { order, items: items ?? [] };
    }),
  });
  if (query.isPending) return <p className="text-sm text-muted-foreground">Caricamento ordine…</p>;
  if (query.isError) return <p role="alert" className="text-sm text-destructive">Consultazione non disponibile. Riprova più tardi.</p>;
  if (!query.data) return <p role="alert" className="text-sm text-muted-foreground">Ordine non disponibile o accesso non autorizzato.</p>;
  const { order, items } = query.data;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{order.number}</h2><Badge variant="outline">Sola consultazione</Badge>{order.danea_exported_at ? <Badge variant="secondary">Scaricato da Danea</Badge> : null}</div>
    <section className="space-y-1 text-sm"><h3 className="font-semibold">Consegna richiesta</h3><p>{order.delivery_date ?? 'Data non indicata'}{order.delivery_time_from || order.delivery_time_to ? ` · ${order.delivery_time_from ?? '…'}–${order.delivery_time_to ?? '…'}` : ''}</p><p>{order.delivery_address_text ?? 'Luogo non indicato'}</p></section>
    {order.supplier_notes || order.notes ? <section className="text-sm"><h3 className="font-semibold">Note del cliente</h3><p className="whitespace-pre-wrap break-words">{order.supplier_notes || order.notes}</p></section> : null}
    <section>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Prodotti ordinati</h3><OrderItemDisplayMenu value={itemDisplay} onChange={setItemDisplay} withPrice={false} /></div>
      <ul className="divide-y divide-border">{items.map(item => <li key={item.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><div className="min-w-0 flex-1">{itemDisplay.name ? <p className="break-words font-medium">{item.product_name ?? 'Prodotto'}</p> : null}{itemDisplay.code && item.product_code ? <p className="break-words text-xs text-muted-foreground">Cod. {item.product_code}</p> : null}{itemDisplay.notes && item.notes ? <p className="whitespace-pre-wrap break-words text-muted-foreground">{item.notes}</p> : null}</div>{itemDisplay.quantity ? <p className="max-w-28 break-words text-right">{item.purchase_quantity == null ? '—' : fmtQty.format(item.purchase_quantity)} {item.purchase_unit_code ?? ''}</p> : null}</li>)}</ul>
    </section>
  </div>;
}

type OrderRow = {
  id: string;
  number: string | null;
  status: string;
  created_at: string;
  sent_at: string | null;
  delivery_date: string | null;
  delivery_time_from: string | null;
  delivery_time_to: string | null;
  delivery_address_text: string | null;
  notes: string | null;
  buyer: string;
  modified_at: string | null;
  seen_at: string | null;
  danea_exported_at: string | null;
  phone_order: boolean;
  cancel_reason: string | null;
  contested: boolean;
};

type ItemRow = {
  id: string;
  order_id: string;
  product_name: string | null;
  product_code: string | null;
  purchase_quantity: number | null;
  purchase_unit_code: string | null;
  ordered_quantity: number | null;
  unit_code: string | null;
  unit_cost: number | null;
  price_unit_code: string | null;
  notes: string | null;
  previous_quantity: number | null;
};

const STATUS_LABEL: Record<string, string> = {
  inviato: "Ricevuto",
  parzialmente_consegnato: "Parzialmente consegnato",
  consegnato: "Consegnato",
  chiuso: "Chiuso",
  annullato: "Annullato",
};

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  inviato: "default",
  parzialmente_consegnato: "secondary",
  consegnato: "secondary",
  chiuso: "outline",
  annullato: "destructive",
};

const fmtDateTime = new Intl.DateTimeFormat("it-IT", { dateStyle: "short", timeStyle: "short" });
const fmtDate = new Intl.DateTimeFormat("it-IT", { dateStyle: "medium" });
const fmtQty = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });

export function ReceivedOrdersPanel({ companyId }: { companyId: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [itemDisplay, setItemDisplay] = useOrderItemDisplay(false);

  const ordersQuery = useQuery({
    queryKey: ["received-orders", companyId, "seller-scoped"],
    enabled: Boolean(companyId),
    queryFn: async (): Promise<OrderRow[]> => {
      const { data, error } = await supabase
        .from("purchase_orders")
        .select("id,number,status,origin,created_at,sent_at,delivery_date,delivery_time_from,delivery_time_to,delivery_address_text,notes,seen_by_supplier_at,customer_modified_at,danea_exported_at,cancel_reason,purchase_deliveries(status),companies!purchase_orders_company_id_fkey(legal_name),supplier_customer_relations!inner(seller_company_id)")
        .eq("supplier_customer_relations.seller_company_id", companyId)
        .neq("status", "bozza")
        .order("created_at", { ascending: false });
      if (error) throw error;
      // Annullato prima che il fornitore lo aprisse: non c'è nulla da preparare,
      // quindi non compare nella schermata operativa (resta solo la notifica).
      return (data ?? []).filter((o) => isReceivedOrder({ status: o.status, sellerCompanyId: o.supplier_customer_relations?.seller_company_id ?? null }, companyId) && !(o.status === "annullato" && !o.seen_by_supplier_at)).map((o) => ({
        id: o.id,
        number: o.number,
        status: o.status,
        created_at: o.created_at,
        sent_at: o.sent_at,
        delivery_date: o.delivery_date,
        delivery_time_from: o.delivery_time_from,
        delivery_time_to: o.delivery_time_to,
        delivery_address_text: o.delivery_address_text,
        notes: o.notes,
        modified_at: o.customer_modified_at,
        seen_at: o.seen_by_supplier_at,
        danea_exported_at: o.danea_exported_at,
        phone_order: o.origin === "telefonico_ddt",
        cancel_reason: o.cancel_reason,
        contested: ((o as { purchase_deliveries?: { status: string }[] | null }).purchase_deliveries ?? []).some((d) => d.status === "in_contestazione"),
        buyer: (o.companies as { legal_name: string | null } | null)?.legal_name ?? "Cliente",
      }));
    },
  });

  const itemsQuery = useQuery({
    queryKey: ["received-order-items", companyId, "seller-scoped"],
    enabled: Boolean(companyId),
    queryFn: async (): Promise<ItemRow[]> => {
      const { data, error } = await supabase
        .from("purchase_order_items")
        .select("id,order_id,product_name,product_code,purchase_quantity,purchase_unit_code,ordered_quantity,unit_code,unit_cost,price_unit_code,notes,previous_quantity,purchase_orders!inner(status,supplier_customer_relations!inner(seller_company_id))")
        .eq("purchase_orders.supplier_customer_relations.seller_company_id", companyId)
        .neq("purchase_orders.status", "bozza");
      if (error) throw error;
      return (data ?? []) as ItemRow[];
    },
  });

  const qc = useQueryClient();
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["received-orders", companyId] }),
      qc.invalidateQueries({ queryKey: ["received-order-items", companyId] }),
      qc.invalidateQueries({ queryKey: ["received-order-extras", companyId] }),
    ]);
  const extrasQuery = useQuery({
    queryKey: ["received-order-extras", companyId],
    enabled: Boolean(companyId),
    queryFn: async () => {
      const [{ data: reqs }, { data: removed }] = await Promise.all([
        supabase.from("purchase_order_change_requests").select("id,order_id,note,status,requested_at").eq("seller_company_id", companyId).eq("status", "in_attesa"),
        supabase.from("purchase_order_changes").select("order_id,label,old_value,changed_at").eq("seller_company_id", companyId).eq("field", "item_removed"),
      ]);
      return { reqs: reqs ?? [], removed: removed ?? [] };
    },
  });
  const [cancelling, setCancelling] = useState<OrderRow | null>(null);
  const [reason, setReason] = useState("");
  const [danea, setDanea] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const decide = useMutation({
    mutationFn: async (v: { id: string; accept: boolean; note: string }) => {
      const { error } = await supabase.rpc("decide_order_change", { _request_id: v.id, _accept: v.accept, _note: v.note });
      if (error) throw new Error(error.message);
      return v.accept;
    },
    onSuccess: async (accept) => {
      setRejecting(null);
      setRejectNote("");
      await refresh();
      toast.success(accept ? "Richiesta accettata: il cliente può modificare l'ordine" : "Richiesta rifiutata: il cliente riceve la notifica");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const cancel = useMutation({
    mutationFn: async (o: OrderRow) => {
      const { data, error } = await supabase.rpc("supplier_cancel_order", { _order_id: o.id, _reason: reason });
      if (error) throw new Error(error.message);
      return data as string | null;
    },
    onSuccess: async (exported) => {
      setCancelling(null);
      setReason("");
      await refresh();
      toast.success("Ordine annullato: il cliente riceve la notifica");
      if (exported) setDanea(exported);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const allOrders = ordersQuery.data ?? [];
  // Lampadina tramogge: sola lettura; accesa solo su ordini «In lavorazione» non scaricati da Danea, spenta su «Da preparare» (lo decide il database).
  const hopperLights = useOrderItemHoppers(allOrders.filter((o) => o.status === "inviato" || o.status === "parzialmente_consegnato").map((o) => o.id));
  const progressQuery = useQuery({
    queryKey: ["received-orders-progress", companyId, allOrders.map((o) => o.id).join(",")],
    enabled: allOrders.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("order_delivery_progress", { _order_ids: allOrders.map((o) => o.id) });
      if (error) throw error;
      return new Map((data ?? []).map((d) => [d.order_id, d]));
    },
  });
  // Passaggio di preparazione: stessa regola del database usata da Preparazione, lampadina e porta. Sola lettura.
  const openOrderIds = allOrders.filter((o) => o.status === "inviato" || o.status === "parzialmente_consegnato").map((o) => o.id).sort();
  const stageQuery = useQuery({
    queryKey: ["received-orders-preparation-stage", companyId, openOrderIds.join(",")],
    enabled: openOrderIds.length > 0,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("order_preparation_stage", { _order_ids: openOrderIds });
      if (error) throw error;
      return new Map((data ?? []).map((d) => [d.order_id, d.stage]));
    },
  });
  const phoneDocs = usePhoneOrderDocuments(allOrders.filter((o) => o.phone_order).map((o) => o.id));
  const facts = (o: OrderRow) => ({ ...o, progress: progressQuery.data?.get(o.id) ?? null, phone_document: phoneDocs.data?.get(o.id) ?? null });
  const [filterChoice, setFilterChoice] = useState<SellerOrderFilter | null>(null);
  const filter = filterChoice ?? initialSellerFilter(allOrders.map(facts));
  const orders = sortSellerOrders(allOrders.map(facts).filter((o) => matchesSellerFilter(o, filter)));
  const counts = Object.fromEntries(SELLER_FILTERS.map((f) => [f, allOrders.filter((o) => matchesSellerFilter(facts(o), f)).length])) as Record<SellerOrderFilter, number>;
  const itemsByOrder = new Map<string, ItemRow[]>();
  for (const it of itemsQuery.data ?? []) {
    const list = itemsByOrder.get(it.order_id) ?? [];
    list.push(it);
    itemsByOrder.set(it.order_id, list);
  }

  if (ordersQuery.isLoading) {
    return <p className="text-sm text-muted-foreground">Caricamento ordini…</p>;
  }
  if (ordersQuery.error) {
    return <p className="text-sm text-destructive">Errore nel caricamento degli ordini ricevuti.</p>;
  }
  if (allOrders.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
          <Inbox className="size-8 text-muted-foreground" />
          <p className="text-sm font-medium">Nessun ordine ricevuto</p>
          <p className="text-xs text-muted-foreground">
            Quando un cliente collegato in B2B ti invia un ordine, lo trovi qui e nella campanella delle notifiche.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-2">
      <div className="hidden flex-wrap gap-2 sm:flex" role="tablist" aria-label="Filtra ordini">
        {SELLER_FILTERS.map((f) => (
          <Button key={f} role="tab" aria-selected={filter === f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilterChoice(f)}>
            {SELLER_FILTER_LABELS[f]} ({counts[f]})
          </Button>
        ))}
      </div>
      <div className="sm:hidden">
        <Select value={filter} onValueChange={(v) => setFilterChoice(v as SellerOrderFilter)}>
          <SelectTrigger aria-label="Filtra ordini"><SelectValue /></SelectTrigger>
          <SelectContent>{SELLER_FILTERS.map((f) => <SelectItem key={f} value={f}>{SELLER_FILTER_LABELS[f]} ({counts[f]})</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {orders.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nessun ordine in questa scheda.</p> : null}
      {progressQuery.isError || phoneDocs.isError ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm"><span>Stato non disponibile</span><Button variant="outline" size="sm" disabled={progressQuery.isFetching || phoneDocs.isFetching} onClick={() => void Promise.all([progressQuery.refetch(), phoneDocs.refetch()])}>Riprova</Button></div> : null}
      <Dialog open={Boolean(cancelling)} onOpenChange={(v) => (!v ? setCancelling(null) : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Annullare l'ordine {cancelling?.number}?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Il cliente riceve la notifica. Resta nello storico con il motivo.</p>
          <Textarea aria-label="Motivo" placeholder="Motivo dell'annullamento" value={reason} onChange={(e) => setReason(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelling(null)}>No</Button>
            <Button variant="destructive" disabled={cancel.isPending} onClick={() => cancelling && cancel.mutate(cancelling)}>
              Sì, annulla ordine
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(danea)} onOpenChange={(v) => (!v ? setDanea(null) : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Promemoria Danea</DialogTitle>
          </DialogHeader>
          <p className="text-sm">
            Ordine già esportato in Danea il {danea ? fmtDateTime.format(new Date(danea)) : ""} — ricordati di annullarlo anche in Danea.
          </p>
          <DialogFooter>
            <Button onClick={() => setDanea(null)}>Ho capito</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(rejecting)} onOpenChange={(v) => (!v ? setRejecting(null) : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rifiuta la richiesta</DialogTitle>
          </DialogHeader>
          <Textarea aria-label="Motivo rifiuto" placeholder="Motivo (facoltativo)" value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>Chiudi</Button>
            <Button disabled={decide.isPending} onClick={() => rejecting && decide.mutate({ id: rejecting, accept: false, note: rejectNote })}>
              Rifiuta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {orders.map((o) => {
        const items = itemsByOrder.get(o.id) ?? [];
        const expanded = open === o.id;
        const phoneDoc = phoneDocs.data?.get(o.id) ?? null;
        return (
          <Card key={o.id}>
            <button
              type="button"
              className="flex w-full items-center gap-3 px-4 py-3 text-left"
              onClick={() => {
                setOpen(expanded ? null : o.id);
                // Prima apertura del fornitore: blocca l'ordine lato cliente (lucchetto).
                if (!expanded && o.status !== "bozza" && o.status !== "annullato") {
                  // La chiamata va attesa (.then): senza, la richiesta non parte mai.
                  void supabase.rpc("mark_order_seen_by_supplier", { _order_id: o.id }).then(() => refresh());
                }
              }}
            >
              {expanded ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{o.number ?? "Ordine"}</span>
                  {(() => { if (o.phone_order && (!phoneDocs.isSuccess || !progressQuery.isSuccess)) return <Badge variant="outline">{phoneDocs.isError || progressQuery.isError ? "Stato non disponibile" : "Caricamento stato…"}</Badge>; const t = sellerOrderTimeline(facts(o)); const dead = o.status === "annullato"; return <>
                    <Badge variant={dead ? "destructive" : "outline"} className="gap-1.5"><span className={`h-2 w-2 shrink-0 rounded-full ${t.currentColor}`} aria-hidden="true" />{t.currentLabel}</Badge>
                    {t.contested && !dead ? <Badge variant="destructive">Contestato</Badge> : null}
                    {t.notDelivered && !dead ? <Badge variant="destructive">Non consegnato</Badge> : null}
                  </>; })()}
                  {o.modified_at && !o.seen_at && o.status === "inviato" ? (
                    <Badge variant="outline" className="border-warning text-warning-foreground bg-warning/20">Modificato</Badge>
                  ) : null}
                  {(() => { const stage = stageQuery.isError ? null : parsePreparationStage(stageQuery.data?.get(o.id)); return stage ? (
                    <Badge variant="outline" className={PREPARATION_STAGE_TONE[stage].badge} title="Passaggio di preparazione">{PREPARATION_STAGE_LABEL[stage]}</Badge>
                  ) : null; })()}
                  {o.phone_order ? <Badge variant="outline">Ordine telefonico</Badge> : null}
                  {o.danea_exported_at ? (
                    <Badge variant="outline">Scaricato da Danea</Badge>
                  ) : null}
                  {o.danea_exported_at && o.status === "annullato" ? (
                    <Badge variant="destructive">Annullato dopo lo scarico in Danea: annullare anche in Danea</Badge>
                  ) : null}
                  {o.danea_exported_at && o.status !== "annullato" && o.modified_at && new Date(o.modified_at) > new Date(o.danea_exported_at) ? (
                    <Badge variant="outline" className="border-warning text-warning-foreground bg-warning/20">Modificato dopo lo scarico in Danea</Badge>
                  ) : null}
                  {(extrasQuery.data?.reqs ?? []).some((r) => r.order_id === o.id) ? (
                    <Badge variant="outline"><MessageSquare className="mr-1 h-3 w-3" />Richiesta modifica</Badge>
                  ) : null}
                </div>
                <p className="truncate text-sm text-muted-foreground">
                  {o.buyer} · {fmtDateTime.format(new Date(o.sent_at ?? o.created_at))}
                  {items.length > 0 ? ` · ${items.length} prodott${items.length === 1 ? "o" : "i"}` : ""}
                </p>
              </div>
            </button>
            {openOrderIds.includes(o.id) && (stageQuery.isError || (stageQuery.isSuccess && !parsePreparationStage(stageQuery.data?.get(o.id)))) ? <div role="status" className="flex flex-wrap items-center gap-2 px-4 pb-3 text-sm"><span>Stato non disponibile</span><Button variant="outline" size="sm" disabled={stageQuery.isFetching} onClick={() => void stageQuery.refetch()}>Riprova</Button></div> : null}
            {expanded ? (
              <CardContent className="space-y-3 border-t pt-3">
                {phoneDoc ? <>{phoneDocs.isSuccess && progressQuery.isSuccess ? <OrderTimelineBar timeline={sellerOrderTimeline(facts(o))} /> : null}<PhoneOrderDocumentBlock doc={phoneDoc} /></> : null}
                {(extrasQuery.data?.reqs ?? []).filter((r) => r.order_id === o.id).map((r) => (
                  <div key={r.id} className="space-y-2 rounded-md border border-warning bg-warning/10 p-3 text-sm">
                    <p className="font-medium">Il cliente chiede una modifica</p>
                    <p>{r.note}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, accept: true, note: "" })}>
                        Accetta (sblocca l'ordine)
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setRejecting(r.id)}>Rifiuta</Button>
                    </div>
                  </div>
                ))}
                {o.status === "annullato" && o.cancel_reason ? (
                  <p className="text-sm text-destructive">Motivo annullamento: {o.cancel_reason}</p>
                ) : null}
                {o.delivery_date || o.delivery_address_text ? (
                  <div className="text-sm">
                    <p className="font-medium">Consegna richiesta</p>
                    <p className="text-muted-foreground">
                      {o.delivery_date ? fmtDate.format(new Date(o.delivery_date)) : null}
                      {o.delivery_time_from || o.delivery_time_to
                        ? ` · ${o.delivery_time_from ?? "…"}–${o.delivery_time_to ?? "…"}`
                        : null}
                    </p>
                    {o.delivery_address_text ? <p className="text-muted-foreground">{o.delivery_address_text}</p> : null}
                  </div>
                ) : null}
                {o.notes && (!phoneDoc || !isAutomaticPhoneOrderNote(o.notes)) ? (
                  <div className="text-sm">
                    <p className="font-medium">Note del cliente</p>
                    <p className="text-muted-foreground">{o.notes}</p>
                  </div>
                ) : null}
                {!phoneDoc ? <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">Prodotti ordinati</p><OrderItemDisplayMenu value={itemDisplay} onChange={setItemDisplay} /></div>
                  {items.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nessuna riga disponibile.</p>
                  ) : (
                    <ul className="divide-y rounded-md border">
                      {items.map((it) => (
                        <li
                          key={it.id}
                          className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 px-3 py-2 text-sm ${
                            it.previous_quantity != null && it.previous_quantity !== it.purchase_quantity ? "border-l-4 border-l-warning bg-warning/10" : ""
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="flex min-w-0 items-start gap-1.5 font-medium">{itemDisplay.name ? <span className="min-w-0 whitespace-normal break-words">{it.product_name ?? "Prodotto"}</span> : null}<HopperLight hopper={hopperLights.get(it.id)} /></p>
                            {itemDisplay.code && it.product_code ? <p className="break-words text-xs text-muted-foreground">Cod. {it.product_code}</p> : null}
                          </div>
                          <div className="max-w-28 break-words text-right">
                            {itemDisplay.quantity ? <p>
                              {it.purchase_quantity != null ? fmtQty.format(it.purchase_quantity) : "—"}{" "}
                              {it.purchase_unit_code ?? it.unit_code ?? ""}
                            </p> : null}
                            {it.previous_quantity != null && it.previous_quantity !== it.purchase_quantity ? (
                              <p className="text-xs">
                                <TriangleAlert className="mr-1 inline h-3 w-3" />
                                {it.previous_quantity === 0 ? "Nuovo prodotto" : `prima ${fmtQty.format(it.previous_quantity)}, ora ${fmtQty.format(it.purchase_quantity ?? 0)}`}
                              </p>
                            ) : null}
                          </div>
                          {(() => {
                              const note = orderPriceNote({
                                unitCost: it.unit_cost,
                                priceUnitCode: it.price_unit_code,
                                purchaseUnitCode: it.purchase_unit_code ?? it.unit_code,
                                isB2b: true,
                              });
                              return note ? (
                                <p className="col-span-2 min-w-0 break-words text-xs text-muted-foreground">
                                  {itemDisplay.price ? note.price : null}
                                  {note.weigh ? <span className="block font-medium text-foreground">Da pesare al carico</span> : null}
                                </p>
                              ) : null;
                          })()}
                          {itemDisplay.notes && it.notes ? <p className="col-span-2 min-w-0 whitespace-pre-wrap break-words text-xs text-muted-foreground">{it.notes}</p> : null}
                        </li>
                      ))}
                    </ul>
                  )}
                  {(extrasQuery.data?.removed ?? []).filter((r) => r.order_id === o.id).map((r, i) => (
                    <p key={i} className="rounded-md border-l-4 border-l-warning bg-warning/10 px-3 py-1 text-sm line-through">
                      {r.label} {r.old_value ? `(${r.old_value})` : ""} — tolto dal cliente
                    </p>
                  ))}
                </div> : null}
                {o.status === "inviato" ? (
                  <Button size="sm" variant="destructive" onClick={() => setCancelling(o)}>
                    <Trash2 className="mr-1 h-4 w-4" /> Annulla ordine
                  </Button>
                ) : null}
              </CardContent>
            ) : null}
          </Card>
        );
      })}
    </div>
  );
}
