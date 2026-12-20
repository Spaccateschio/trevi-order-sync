import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpToLine, RotateCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/hooks/use-identity";
import { companyCardOrder, type CompanyCardOrder } from "@/lib/card-order.functions";
import { CARD_ORDER_MODES, mergeCardMove, sortCards, type CardOrderMode, type OrderableCard } from "@/lib/card-order";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function useCompanyCardOrder(companyId: string) {
  const { data: identity } = useIdentity();
  const memberId = identity?.memberships.find((m) => m.companyId === companyId)?.memberId;
  const run = useServerFn(companyCardOrder);
  const client = useQueryClient();
  const key = ["company-card-order", companyId, memberId];
  const query = useQuery({ queryKey: key, enabled: Boolean(memberId), queryFn: () => run({ data: { memberId: memberId!, mode: null, productIds: [], version: 0 } }), staleTime: 0 });
  const prefs = query.data ?? { mode: "alfabetico" as const, productIds: [], version: 0 };
  const mutation = useMutation({
    mutationFn: (next: { mode: CardOrderMode; productIds: string[] }) => run({ data: { memberId: memberId!, ...next, version: prefs.version } }),
    onSuccess: (next: CompanyCardOrder) => { client.setQueryData(key, next); },
    onError: (error: Error) => { toast.error(error.message); void query.refetch(); },
  });
  const busy = mutation.isPending || !query.isSuccess;
  return {
    prefs, busy, error: query.isError, retry: () => { void query.refetch(); },
    choose: (mode: CardOrderMode, ids: string[]) => mutation.mutate({ mode, productIds: mode === "personalizzata" ? [...new Set([...prefs.productIds, ...ids])] : prefs.productIds }),
    reset: () => mutation.mutate({ mode: "alfabetico", productIds: [] }),
    move: (id: string, step: -1 | 1 | "top", ids: string[]) => mutation.mutate({ mode: "personalizzata", productIds: mergeCardMove(prefs.productIds, ids, id, step) }),
    sort: <T,>(items: readonly T[], describe: (item: T) => OrderableCard): T[] => sortCards(items.map((value) => ({ ...describe(value), value })), prefs.mode, prefs.productIds).map((item) => item.value),
  };
}
export type CardOrderController = ReturnType<typeof useCompanyCardOrder>;
export function CardOrderButton({ order, ids }: { order: CardOrderController; ids: string[] }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button type="button" variant="outline" size="sm" onClick={() => { order.retry(); setOpen(true); }}><ArrowUpDown className="size-4" />Ordine card</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-sm"><DialogHeader><DialogTitle>Ordine card</DialogTitle><DialogDescription>Stessa sequenza in Inventario e Lista della Spesa, per tutta l’azienda. Tutti possono modificarla. Quantità e ordini restano invariati.</DialogDescription></DialogHeader>
      {CARD_ORDER_MODES.map((mode) => <Button type="button" key={mode.value} variant={order.prefs.mode === mode.value ? "default" : "outline"} disabled={order.busy || mode.value === "settore"} onClick={() => order.choose(mode.value, ids)}>{mode.label}{mode.value === "settore" ? " · da definire" : ""}</Button>)}
      {order.error ? <Button variant="outline" onClick={order.retry}>Riprova lettura ordinamento</Button> : null}
      <Button type="button" variant="ghost" disabled={order.busy} onClick={order.reset}><RotateCcw className="size-4" />Ripristina</Button>
      <p className="text-xs text-muted-foreground">Con Posizione personalizzata usa le frecce sulle card. I prodotti nuovi vengono in fondo.</p>
      <Button type="button" onClick={() => setOpen(false)}>Fatto</Button>
    </DialogContent></Dialog>
  </>;
}
export function CardOrderArrows({ order, id, name, ids }: { order: CardOrderController; id: string; name: string; ids: string[] }) {
  if (order.prefs.mode !== "personalizzata" || !id) return null;
  const unique = [...new Set(ids)]; const at = unique.indexOf(id);
  if (at < 0) return null;
  return <div className="flex justify-end border-b border-border/50">
    <Button type="button" size="icon" variant="ghost" className="h-9 w-9" disabled={order.busy || at === 0} aria-label={`Porta in cima ${name}`} onClick={() => order.move(id, "top", unique)}><ArrowUpToLine className="size-4" /></Button>
    <Button type="button" size="icon" variant="ghost" className="h-9 w-9" disabled={order.busy || at === 0} aria-label={`Sposta su ${name}`} onClick={() => order.move(id, -1, unique)}><ArrowUp className="size-4" /></Button>
    <Button type="button" size="icon" variant="ghost" className="h-9 w-9" disabled={order.busy || at === unique.length - 1} aria-label={`Sposta giù ${name}`} onClick={() => order.move(id, 1, unique)}><ArrowDown className="size-4" /></Button>
  </div>;
}
