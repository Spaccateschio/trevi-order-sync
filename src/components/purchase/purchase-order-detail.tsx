import { OrderTimelineBar } from "./order-timeline-bar";
import { phoneOrderFacts, phoneOrderTimeline } from "./phone-order-presentation";
import { PhoneOrderDocumentBlock, usePhoneOrderDocuments } from "./phone-order-document";
import { orderTimeline } from "./order-list-presentation";
import { deliveryTimelineFacts } from "@/lib/incassi/incassi-link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, Copy, Link2, PackagePlus, Send, Truck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { DeliveryComparisonPanel } from "./delivery-comparison-panel";
import { DeliveryDeclarationPanel } from "./delivery-declaration-panel";
import { GoodsReceiptPanel } from "./goods-receipt-panel";
import { AutoConfirmedLines } from "./auto-confirmed-lines";
import { ReceiveGoodsPanel } from "./receive-goods-panel";
import { OrderDeliverySection } from "./order-delivery-section";
import { sortOrderItemsAlphabetically } from "./order-items-sort";
import { SendOrderDialog, type SendChannel } from "./send-order-dialog";
import { OrderShareDialog } from "./order-share-dialog";
import { hasRole, useIdentity } from "@/hooks/use-identity";
import { priceUnitDiffers } from "@/lib/order-sharing";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { dateTimeShort, qty } from "@/lib/inventory";
import type { LocationRow } from "@/lib/inventory";
import { PriceInfoNotice } from "@/components/pricing/price-info-notice";
import {
  DELIVERY_ORIGIN_LABEL,
  DELIVERY_STATUS_LABEL,
  ORDER_STATUS_LABEL,
  SEND_STATUS_LABEL,
  orderPriceNote,
  type DeliveryRow,
  type OrderItemRow,
  type OrderOverviewRow,
  type ReceiptRow,
} from "@/lib/purchase";
import {
  createOrderShareLink,
  managePurchaseOrder,
  openGoodsReceipt,
  openPurchaseDelivery,
  revokeOrderShareLink,
  getOrderShareHistory,
  undoNonB2bOrderSend,
} from "@/lib/purchase.functions";

type ShareLink = {
  id: string;
  recipient_label: string | null;
  expires_at: string;
  revoked_at: string | null;
  access_count: number;
  last_access_at: string | null;
};

/** Scheda ordine: quantità ordinate congelate, dichiarazioni, confronto e carico merce. */
export function PurchaseOrderDetail({
  order,
  companyId,
  locations,
  initialReceiving = false,
  onReceived,
}: {
  order: OrderOverviewRow;
  companyId: string;
  locations: LocationRow[];
  initialReceiving?: boolean;
  onReceived?: (() => void) | undefined;
}) {
  const queryClient = useQueryClient();
  const runOrder = useServerFn(managePurchaseOrder);
  const runOpenDelivery = useServerFn(openPurchaseDelivery);
  const runOpenReceipt = useServerFn(openGoodsReceipt);
  const runShare = useServerFn(createOrderShareLink);
  const runRevoke = useServerFn(revokeOrderShareLink);
  const runHistory = useServerFn(getOrderShareHistory);
  const runUndo = useServerFn(undoNonB2bOrderSend);
  const identity = useIdentity();
  const [resendOpen, setResendOpen] = useState(false);
  const [undoOpen, setUndoOpen] = useState(false);
  const [undoReason, setUndoReason] = useState("");
  const [undoKey, setUndoKey] = useState<string | null>(null);
  const history = useQuery({ queryKey: ["order-share-history", order.order_id], queryFn: () => runHistory({ data: { orderId: order.order_id } }) });

  const [openDeliveryId, setOpenDeliveryId] = useState<string | null>(null);
  const [sendOpen, setSendOpen] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [receiving, setReceiving] = useState<{ deliveryId: string | null } | null>(initialReceiving ? { deliveryId: null } : null);

  const itemsQuery = useQuery({
    queryKey: ["order-items", order.order_id],
    queryFn: async (): Promise<OrderItemRow[]> => {
      const { data, error } = await supabase
        .from("purchase_order_items")
        .select(
          "id, product_id, ordered_quantity, unit_code, purchase_quantity, purchase_unit_code, unit_cost, price_unit_code, supplier_product_code, products(code, description), product_supplier_links(supplier_company_id)",
        )
        .eq("order_id", order.order_id)
        .order("created_at");
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as OrderItemRow[];
    },
  });

  // Articoli aggiunti dal fornitore in Preparazione: sola lettura, mai parte delle righe ordinate.
  const addedQuery = useQuery({
    queryKey: ["order-added-lines", order.order_id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("order_added_lines", { _order_ids: [order.order_id] });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const progressQuery = useQuery({
    queryKey: ["order-progress", order.order_id],
    queryFn: async () => {
      const { data, error } = await supabase.from("purchase_orders").select("sent_at, seen_by_supplier_at, danea_exported_at").eq("id", order.order_id).maybeSingle();
      if (error) throw new Error(error.message);
      const { data: prog, error: progressError } = await supabase.rpc("order_delivery_progress", { _order_ids: [order.order_id] });
      if (progressError) throw new Error(progressError.message);
      return data ? { ...data, progress: prog?.[0] ?? null } : data;
    },
  });

  const phoneDocsQuery = usePhoneOrderDocuments([order.order_id]);
  const phoneDoc = phoneDocsQuery.data?.get(order.order_id) ?? null;

  const deliveriesQuery = useQuery({
    queryKey: ["order-deliveries", order.order_id],
    queryFn: async (): Promise<DeliveryRow[]> => {
      const { data, error } = await supabase
        .from("purchase_deliveries")
        .select(
          "id, sequence, origin, status, notes, declared_by_name, declared_at, accepted_at, created_at",
        )
        .eq("order_id", order.order_id)
        .order("sequence");
      if (error) throw new Error(error.message);
      return (data ?? []) as DeliveryRow[];
    },
  });

  const receiptsQuery = useQuery({
    queryKey: ["order-receipts", order.order_id],
    queryFn: async (): Promise<ReceiptRow[]> => {
      const { data, error } = await supabase
        .from("goods_receipts")
        .select("id, number, status, location_id, received_at, confirmed_at, delivery_id")
        .eq("order_id", order.order_id)
        .order("received_at");
      if (error) throw new Error(error.message);
      return (data ?? []) as ReceiptRow[];
    },
  });

  const linksQuery = useQuery({
    queryKey: ["order-share-links", order.order_id],
    queryFn: async (): Promise<ShareLink[]> => {
      const { data, error } = await supabase
        .from("purchase_order_share_links")
        .select("id, recipient_label, expires_at, revoked_at, access_count, last_access_at")
        .eq("order_id", order.order_id)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as ShareLink[];
    },
  });

  // Stessa regola del database (manage_purchase_order): B2B solo se l'ordine ha un collegamento attivo.
  const relationQuery = useQuery({
    queryKey: ["order-relation", order.order_id],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase
        .from("purchase_orders")
        .select("relation_id")
        .eq("id", order.order_id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return Boolean(data?.relation_id);
    },
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["purchase-orders", companyId] }),
      queryClient.invalidateQueries({ queryKey: ["order-items", order.order_id] }),
      queryClient.invalidateQueries({ queryKey: ["order-deliveries", order.order_id] }),
      queryClient.invalidateQueries({ queryKey: ["order-receipts", order.order_id] }),
      queryClient.invalidateQueries({ queryKey: ["order-share-links", order.order_id] }),
      queryClient.invalidateQueries({ queryKey: ["order-share-history", order.order_id] }),
    ]);
  };

  const action = useMutation({
    mutationFn: (payload: {
      action: "send" | "set_destination" | "cancel" | "close";
      destinationLocationId?: string;
      sendChannel?: SendChannel | null;
    }) =>
      runOrder({
        data: {
          orderId: order.order_id,
          action: payload.action,
          destinationLocationId: payload.destinationLocationId ?? null,
          notes: null,
          sendChannel: payload.sendChannel ?? null,
        },
      }),
    onSuccess: async () => {
      setSendOpen(false);
      await refresh();
      toast.success("Ordine aggiornato");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const newDelivery = useMutation({
    mutationFn: () =>
      runOpenDelivery({
        data: { orderId: order.order_id, origin: "operatore_interno", declaredByName: null },
      }),
    onSuccess: async (result) => {
      await refresh();
      setOpenDeliveryId(result.deliveryId);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const newReceipt = useMutation({
    mutationFn: (deliveryId: string) => runOpenReceipt({ data: { deliveryId } }),
    onSuccess: async (result) => {
      await refresh();
      setReceiptId(result.receiptId);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const share = useMutation({
    mutationFn: () =>
      runShare({ data: { orderId: order.order_id, recipientLabel: null, validHours: 72, keepExisting: true } }),
    onSuccess: async (result) => {
      setToken(result.token);
      await refresh();
      toast.success("Link creato: copialo ora, non sarà più visibile");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const revoke = useMutation({
    mutationFn: (linkId: string) => runRevoke({ data: { linkId } }),
    onSuccess: async () => {
      setToken(null);
      await refresh();
      toast.success("Link revocato");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const items = itemsQuery.data ?? [];
  const [itemFilter, setItemFilter] = useState("");
  const visibleItems = useMemo(() => {
    const needle = itemFilter.trim().toLowerCase();
    const rows = needle
      ? items.filter((item) =>
          [item.products?.code, item.products?.description, item.supplier_product_code]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(needle)),
        )
      : items;
    return sortOrderItemsAlphabetically(rows);
  }, [items, itemFilter]);
  const undo = useMutation({
    mutationFn: () => {
      const key = undoKey ?? crypto.randomUUID();
      setUndoKey(key);
      return runUndo({ data: { orderId: order.order_id, reason: undoReason, key } });
    },
    onSuccess: async () => { setUndoOpen(false); setUndoReason(""); setUndoKey(null); await refresh(); toast.success("Conferma rettificata"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const deliveries = deliveriesQuery.data ?? [];
  const receipts = receiptsQuery.data ?? [];
  const links = linksQuery.data ?? [];
  const activeLink = links.find((link) => !link.revoked_at);
  const draft = order.status === "bozza";
  // Dettagli secondari chiusi di default sugli ordini inviati: stato solo locale.
  const [showDetails, setShowDetails] = useState(false);
  const details = draft || showDetails;
  const shareUrl = token ? `${window.location.origin}/consegna/${token}` : null;

  if (receiving) {
    return <div className="space-y-4">
      <AutoConfirmedLines orderId={order.order_id} canCorrect={hasRole(identity.data, "amministratore") || hasRole(identity.data, "operatore")} />
      <ReceiveGoodsPanel key={receiving.deliveryId ?? 'new'} orderId={order.order_id} deliveryId={receiving.deliveryId} orderNumber={order.number} supplierName={order.supplier_name} onConfirmed={onReceived} onDone={() => { setReceiving(null); void refresh(); }} />
    </div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-base font-semibold">{order.number}</span>
        <Badge variant="outline">{ORDER_STATUS_LABEL[order.status]}</Badge>
        {order.shopping_list_number ? (
          <span className="text-sm text-muted-foreground">da {order.shopping_list_number}</span>
        ) : null}
      </div>
      {progressQuery.isError || phoneDocsQuery.isError ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm"><span>Stato non disponibile</span><Button variant="outline" size="sm" disabled={progressQuery.isFetching || phoneDocsQuery.isFetching} onClick={() => void Promise.all([progressQuery.refetch(), phoneDocsQuery.refetch()])}>Riprova</Button></div> : null}
      {phoneDoc && progressQuery.isSuccess && phoneDocsQuery.isSuccess && !deliveriesQuery.isError ? <OrderTimelineBar timeline={phoneOrderTimeline(phoneOrderFacts({ status: order.status, document: phoneDoc, progress: progressQuery.data?.progress, contested: deliveriesQuery.data?.some((d) => d.status === "in_contestazione") ?? false }))} /> : null}
      {phoneDoc ? <PhoneOrderDocumentBlock doc={phoneDoc} /> : null}
      {!phoneDoc && phoneDocsQuery.isSuccess && !draft && progressQuery.isSuccess && progressQuery.data ? <OrderTimelineBar timeline={orderTimeline({ status: order.status, sent_at: progressQuery.data.sent_at, seen_by_supplier_at: progressQuery.data.seen_by_supplier_at, supplier_received_at: progressQuery.data.danea_exported_at, contested: (deliveriesQuery.data ?? []).some((d) => d.status === "in_contestazione"), ...deliveryTimelineFacts(progressQuery.data.progress) })} /> : null}

      {!draft ? <AutoConfirmedLines orderId={order.order_id} canCorrect={hasRole(identity.data, "amministratore") || hasRole(identity.data, "operatore")} /> : null}

      {!draft ? (
        <button type="button" onClick={() => setShowDetails((v) => !v)} aria-expanded={showDetails} className="flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ChevronRight className={`h-4 w-4 transition-transform ${showDetails ? "rotate-90" : ""}`} />
          {showDetails ? "Nascondi dettagli ordine" : "Dettagli ordine (fornitore, consegna, note, prezzi)"}
        </button>
      ) : null}

      {details ? <OrderDeliverySection order={order} companyId={companyId} /> : null}

      {draft ? (
        <div className="rounded-lg border border-border p-3 text-sm">
          <p className="text-xs text-muted-foreground">Destinazione di ricezione</p>
          <Select
            value={order.destination_location_id}
            onValueChange={(value) =>
              action.mutate({ action: "set_destination", destinationLocationId: value })
            }
          >
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {locations.map((location) => (
                <SelectItem key={location.id} value={location.id}>
                  {location.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="mt-2 text-xs text-muted-foreground">
            Tutta la merce di questo ordine arriva qui.
          </p>
        </div>
      ) : null}

      {details ? <div className="rounded-lg border border-border p-3 text-sm">
        <p className="text-xs text-muted-foreground">Quantità</p>
        <p className="mt-1">Ordinato: {qty(order.ordered_total)}</p>
        <p>Dichiarato: {qty(order.declared_total)}</p>
        <p>Caricato in magazzino: {qty(order.received_total)}</p>
      </div> : null}

      {!phoneDoc ? <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            Righe ordinate ({visibleItems.length}{itemFilter ? ` di ${items.length}` : ""}) {draft ? "" : "(congelate all'invio)"}
          </h3>
          {items.length > 5 ? (
            <Input
              value={itemFilter}
              onChange={(e) => setItemFilter(e.target.value)}
              placeholder="Cerca codice o descrizione…"
              aria-label="Cerca nelle righe ordinate"
              className="h-8 w-full sm:w-64"
            />
          ) : null}
        </div>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left text-xs text-muted-foreground">
                <th className="px-3 py-2 font-medium">Codice</th>
                <th className="px-3 py-2 font-medium">Descrizione</th>
                <th className="px-3 py-2 text-right font-medium">Quantità</th>
                {details ? <th className="px-3 py-2 text-right font-medium">Prezzo indicativo</th> : null}
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((item) => {
                const note = orderPriceNote({
                  unitCost: item.unit_cost,
                  priceUnitCode: item.price_unit_code,
                  purchaseUnitCode: item.purchase_unit_code ?? item.unit_code,
                  isB2b: Boolean(item.product_supplier_links?.supplier_company_id),
                });
                return (
                  <tr key={item.id} className="border-b border-border last:border-0 odd:bg-muted/20">
                    <td className="px-3 py-2 align-top whitespace-nowrap text-muted-foreground">
                      {item.products?.code}
                      {item.supplier_product_code ? (
                        <span className="block text-xs">Forn.: {item.supplier_product_code}</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 align-top font-semibold">
                      {item.products?.description}
                    </td>
                    <td className="px-3 py-2 align-top text-right whitespace-nowrap">
                      {/* Dato dell'ordine: quantità nella U.M. d'acquisto. */}
                      <span className="font-semibold">
                        {item.purchase_quantity !== null
                          ? `${qty(item.purchase_quantity)} ${item.purchase_unit_code}`
                          : `${qty(item.ordered_quantity)} ${item.unit_code}`}
                      </span>
                      {item.purchase_quantity !== null && item.purchase_unit_code !== item.unit_code ? (
                        <span className="block text-xs text-muted-foreground">
                          {item.ordered_quantity !== null
                            ? `≈ ${qty(item.ordered_quantity)} ${item.unit_code ?? ""}`
                            : "senza equivalente: peso al Carico Merce"}
                        </span>
                      ) : null}
                    </td>
                    {details ? <td className="px-3 py-2 align-top text-right whitespace-nowrap text-muted-foreground">
                      {/* Prezzo fotografato sull'ordine, con la sua U.M. (indipendente dalla U.M. d'ordine). */}
                      {note ? (
                        <>
                          {note.price}
                          {note.weigh ? <span className="block text-xs font-medium text-foreground">Da pesare al carico</span> : null}
                        </>
                      ) : "—"}
                      {priceUnitDiffers(item.price_unit_code, item.purchase_unit_code ?? item.unit_code) ? (
                        <span className="block text-xs">U.M. prezzo diversa</span>
                      ) : null}
                    </td> : null}
                  </tr>
                );
              })}
              {(addedQuery.data ?? []).map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0 odd:bg-muted/20">
                  <td className="px-3 py-2 align-top text-muted-foreground">—</td>
                  <td className="px-3 py-2 align-top font-semibold">
                    {row.product_name}
                    <Badge variant="outline" className="ml-2 border-primary align-middle">Aggiunto dal fornitore</Badge>
                  </td>
                  <td className="px-3 py-2 align-top text-right whitespace-nowrap font-semibold">
                    {qty(row.quantity)} {row.unit_code}
                  </td>
                  {details ? <td className="px-3 py-2 align-top text-right text-muted-foreground">—</td> : null}
                </tr>
              ))}
              {visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-center text-sm text-muted-foreground">
                    Nessuna riga corrisponde alla ricerca.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section> : null}

      {details && relationQuery.data === true ? (
        <PriceInfoNotice
          sellerCompanyId={
            (itemsQuery.data ?? []).find((i) => i.product_supplier_links?.supplier_company_id)
              ?.product_supplier_links?.supplier_company_id ?? null
          }
        />
      ) : null}

      <div className="flex flex-wrap gap-2">
        {draft ? (
          <>
            <Button onClick={() => setSendOpen(true)} disabled={action.isPending || relationQuery.data === undefined}>
              <Send className="mr-1 h-4 w-4" /> Invia l'ordine al fornitore
            </Button>
            <SendOrderDialog
              open={sendOpen}
              onOpenChange={setSendOpen}
              isB2b={relationQuery.data === true}
              orderId={order.order_id}
              onShared={async () => { setSendOpen(false); await refresh(); }}
              supplierName={order.supplier_name}
              orderNumber={order.number}
              pending={action.isPending}
              onConfirm={(channel) => action.mutate({ action: "send", sendChannel: channel })}
              sellerCompanyId={
                (itemsQuery.data ?? []).find((i) => i.product_supplier_links?.supplier_company_id)
                  ?.product_supplier_links?.supplier_company_id ?? null
              }
            />
          </>
        ) : null}
        {order.status === "inviato" || order.status === "parzialmente_consegnato" ? (
          <>
            <Button onClick={() => setReceiving({ deliveryId: null })} className="font-semibold">
              <Truck className="mr-1 h-4 w-4" /> Registra arrivo merce
            </Button>
            <Button variant="outline" onClick={() => share.mutate()}>
              <Link2 className="mr-1 h-4 w-4" /> Crea link per fornitore esterno
            </Button>
          </>
        ) : null}
        {draft ? (
          <Button variant="ghost" onClick={() => action.mutate({ action: "cancel" })}>
            Annulla ordine
          </Button>
        ) : null}
      </div>

      {relationQuery.data === false && ["inviato", "parzialmente_consegnato", "consegnato", "chiuso"].includes(order.status) ? <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setResendOpen(true)}><Send className="size-4" /> Rimanda ordine</Button>
        {order.status === "inviato" && hasRole(identity.data, "amministratore") ? <Button variant="outline" onClick={() => { setUndoKey(null); setUndoOpen(true); }}>Annulla conferma invio</Button> : null}
      </div> : null}
      {resendOpen ? <OrderShareDialog orderId={order.order_id} mode="resend" onClose={() => setResendOpen(false)} onConfirmed={async () => { await refresh(); }} /> : null}
      <Dialog open={undoOpen} onOpenChange={next => { if (!undo.isPending) setUndoOpen(next); }}><DialogContent><DialogHeader><DialogTitle>Annulla conferma invio</DialogTitle></DialogHeader><p className="text-sm">La rettifica non annulla eventuali messaggi già spediti. Le attività successive possono impedirla.</p><Textarea aria-label="Motivo della rettifica" value={undoReason} onChange={e => setUndoReason(e.target.value)} disabled={undo.isPending} /><Button disabled={!undoReason.trim() || undo.isPending} onClick={() => undo.mutate()}>Conferma rettifica</Button></DialogContent></Dialog>
      <section className="space-y-2"><h3 className="text-sm font-semibold">Storico condivisioni confermate</h3>
        {history.isError ? <p className="text-xs text-destructive">{history.error.message}</p> : history.isPending ? <p className="text-xs">Caricamento…</p> : !history.data?.length ? <p className="text-xs text-muted-foreground">Nessuna condivisione confermata registrata.</p> : history.data.map(event => <div key={event.id} className="border-b border-border py-2 text-xs"><p>{dateTimeShort(event.at)} · {event.actor} · {event.action === "purchase_order.send_confirmation_undone" ? "Rettifica" : event.detail?.mode === "resend" ? "Reinvio" : "Primo invio"}</p><p>{event.detail?.channel ?? "—"} · {event.detail?.recipient ?? "Destinatario non registrato"}</p>{event.detail?.reason ? <p>{event.detail.reason}</p> : null}</div>)}
      </section>

      {shareUrl ? (
        <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <p className="text-xs text-muted-foreground">
            Invia questo indirizzo al fornitore: vale solo per questo ordine.
          </p>
          <p className="mt-1 break-all font-mono text-xs">{shareUrl}</p>
          <Button
            size="sm"
            variant="outline"
            className="mt-2"
            onClick={() => {
              void navigator.clipboard.writeText(shareUrl);
              toast.success("Indirizzo copiato");
            }}
          >
            <Copy className="mr-1 h-4 w-4" /> Copia
          </Button>
        </div>
      ) : null}

      {activeLink ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs">
          <span>
            Link attivo fino al {dateTimeShort(activeLink.expires_at)} · aperture:{" "}
            {activeLink.access_count}
          </span>
          <Button size="sm" variant="ghost" onClick={() => revoke.mutate(activeLink.id)}>
            Revoca
          </Button>
        </div>
      ) : null}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Consegne</h3>
        {deliveries.map((delivery) => (
          <div key={delivery.id} className="rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">Consegna {delivery.sequence}</span>
              <Badge variant="outline">{DELIVERY_STATUS_LABEL[delivery.status]}</Badge>
              <span className="text-xs text-muted-foreground">
                {DELIVERY_ORIGIN_LABEL[delivery.origin]}
              </span>
              {delivery.declared_at ? (
                <span className="text-xs text-muted-foreground">
                  Dichiarata il {dateTimeShort(delivery.declared_at)}
                  {delivery.declared_by_name ? ` da ${delivery.declared_by_name}` : ""}
                </span>
              ) : null}
            </div>

            {!receipts.some(row => row.delivery_id === delivery.id && row.status === 'confermato') ? <Button className="mt-3 font-semibold" onClick={() => setReceiving({ deliveryId: delivery.id })}><Truck className="mr-1 size-4" />Continua ricezione</Button> : null}

            {details && delivery.status === "bozza" ? (
              <div className="mt-3">
                {openDeliveryId === delivery.id ? (
                  <DeliveryDeclarationPanel
                    deliveryId={delivery.id}
                    companyId={companyId}
                    archiveId={order.archive_id}
                    onDone={() => {
                      setOpenDeliveryId(null);
                      void refresh();
                    }}
                  />
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => setOpenDeliveryId(delivery.id)}>
                    Compila il dichiarato
                  </Button>
                )}
              </div>
            ) : details || receipts.some(row => row.delivery_id === delivery.id && row.status === 'confermato') ? (
              <div className="mt-3 space-y-3">
                <DeliveryComparisonPanel
                  deliveryId={delivery.id}
                  canDecide={delivery.status === "dichiarata" || delivery.status === "in_contestazione"}
                />
                {delivery.status === "accettata" || delivery.status === "chiusa_con_rifiuti" ? (
                  (() => {
                    const receipt = receipts.find((row) => row.delivery_id === delivery.id);
                    if (receipt && (receiptId === receipt.id || receipt.status === "confermato")) {
                      return <GoodsReceiptPanel receiptId={receipt.id} />;
                    }
                    return (
                      <Button
                        size="sm"
                        onClick={() =>
                          receipt ? setReceiptId(receipt.id) : newReceipt.mutate(delivery.id)
                        }
                      >
                        <PackagePlus className="mr-1 h-4 w-4" /> Apri il carico merce
                      </Button>
                    );
                  })()
                ) : null}
              </div>
            ) : null}
          </div>
        ))}
        {deliveries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessuna consegna registrata.</p>
        ) : null}
      </section>
    </div>
  );
}
