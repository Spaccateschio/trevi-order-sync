import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { dateTimeShort } from "@/lib/inventory";
import { correctAutoConfirmedReceiptItem } from "@/lib/purchase.functions";

import {
  CORRECTION_REASON_MAX,
  autoConfirmedDifference,
  autoConfirmedQuantityLabel,
  correctionDeltaLabel,
  correctionDraftError,
  currentAutoConfirmedQuantity,
  lastAutoConfirmCorrection,
  lotBelowZeroWarning,
  type AutoConfirmedRow,
} from "./auto-confirm-presentation";

type RawRow = {
  id: string;
  verified_quantity: number;
  unit_code: string | null;
  auto_confirmed_at: string;
  products: { description: string | null; code: string | null } | null;
  purchase_order_items: { product_name: string | null; ordered_quantity: number | null; purchase_quantity: number | null; purchase_unit_code: string | null; unit_code: string | null } | null;
  goods_receipt_item_corrections: Array<{
    delta: number; previous_quantity: number; new_quantity: number; reason: string;
    corrected_by_name: string | null; created_at: string; lot_remaining_after: number | null;
  }>;
};

/**
 * Righe del carico confermate dalla chiusura automatica: etichetta con data e ora e comando «Correggi».
 * Sola lettura con la sessione dell'utente; la correzione passa solo dal comando del database.
 */
export function AutoConfirmedLines({ orderId, canCorrect }: { orderId: string; canCorrect: boolean }) {
  const cache = useQueryClient();
  const runCorrect = useServerFn(correctAutoConfirmedReceiptItem);
  const [editing, setEditing] = useState<AutoConfirmedRow | null>(null);
  const [newQty, setNewQty] = useState("");
  const [reason, setReason] = useState("");

  const query = useQuery({
    queryKey: ["order-auto-confirmed", orderId],
    queryFn: async (): Promise<AutoConfirmedRow[]> => {
      const { data, error } = await supabase
        .from("goods_receipt_items")
        .select("id, verified_quantity, unit_code, auto_confirmed_at, created_at, products(description, code), purchase_order_items(product_name, ordered_quantity, purchase_quantity, purchase_unit_code, unit_code), goods_receipts!inner(order_id, status), goods_receipt_item_corrections(delta, previous_quantity, new_quantity, reason, corrected_by_name, created_at, lot_remaining_after)")
        .eq("goods_receipts.order_id", orderId)
        .eq("goods_receipts.status", "confermato")
        .not("auto_confirmed_at", "is", null)
        .order("created_at");
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as RawRow[]).map((r) => ({
        id: r.id,
        name: r.purchase_order_items?.product_name ?? r.products?.description ?? r.products?.code ?? "Prodotto",
        unit: r.unit_code,
        confirmedQuantity: Number(r.verified_quantity),
        orderedQuantity: r.purchase_order_items?.purchase_quantity ?? r.purchase_order_items?.ordered_quantity ?? null,
        orderedUnit: r.purchase_order_items?.purchase_quantity != null ? r.purchase_order_items.purchase_unit_code ?? r.purchase_order_items.unit_code : r.purchase_order_items?.unit_code ?? null,
        autoConfirmedAt: r.auto_confirmed_at,
        corrections: [...(r.goods_receipt_item_corrections ?? [])]
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .map((c) => ({
            delta: Number(c.delta), previousQuantity: Number(c.previous_quantity), newQuantity: Number(c.new_quantity), reason: c.reason,
            correctedByName: c.corrected_by_name, createdAt: c.created_at, lotRemainingAfter: c.lot_remaining_after === null ? null : Number(c.lot_remaining_after),
          })),
      }));
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!editing) throw new Error("Nessuna riga scelta");
      const problem = correctionDraftError(editing, newQty, reason);
      if (problem) throw new Error(problem);
      return runCorrect({ data: { receiptItemId: editing.id, quantity: Number(newQty.trim().replace(",", ".")), reason: reason.trim() } });
    },
    onSuccess: async (result) => {
      const warning = lotBelowZeroWarning(result.lotRemaining, result.unitCode);
      setEditing(null);
      await Promise.all(["order-auto-confirmed", "product-stock", "product-lots", "inventory-stock"].map((key) => cache.invalidateQueries({ queryKey: [key] })));
      toast.success(`Correzione salvata: rettifica di ${correctionDeltaLabel(result.delta, result.unitCode)}`);
      if (warning) toast.warning(warning);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const rows = query.data ?? [];
  if (!rows.length) return null;
  const problem = editing ? correctionDraftError(editing, newQty, reason) : null;

  return (
    <section className="space-y-2" aria-label="Righe confermate automaticamente">
      <h3 className="text-sm font-semibold">Confermate automaticamente</h3>
      <p className="text-xs text-muted-foreground">Dopo un'ora dalla consegna, alle quantità del documento. Le altre righe restano da confermare a mano.</p>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {rows.map((row) => {
          const last = lastAutoConfirmCorrection(row);
          const difference = autoConfirmedDifference(row);
          const warning = last ? lotBelowZeroWarning(last.lotRemainingAfter, row.unit) : null;
          return (
            <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3">
              <div className="min-w-0 space-y-1">
                <p className="break-words font-semibold">{row.name} <span className="text-sm font-normal text-muted-foreground">{autoConfirmedQuantityLabel(row)}</span></p>
                <Badge className="w-fit bg-success text-xs text-success-foreground">Confermata automaticamente</Badge>
                {difference ? <p className="break-words text-xs text-muted-foreground">Ordinato {difference.ordered.toLocaleString("it-IT")} {difference.unit}, arrivato {difference.arrived.toLocaleString("it-IT")} {difference.unit}</p> : null}
                <p className="text-xs text-muted-foreground">{dateTimeShort(row.autoConfirmedAt)}</p>
                {last ? (
                  <>
                    <Badge variant="outline" className="w-fit border-primary text-xs">Corretta da {last.correctedByName ?? "un collaboratore"}</Badge>
                    <p className="break-words text-xs text-muted-foreground">
                      {dateTimeShort(last.createdAt)} · {last.previousQuantity.toLocaleString("it-IT")} → {last.newQuantity.toLocaleString("it-IT")}{row.unit ? ` ${row.unit}` : ""} · {last.reason}. Il carico di prima resta scritto; rettifica di {correctionDeltaLabel(last.delta, row.unit)}.
                    </p>
                    {warning ? <p className="text-xs font-medium text-destructive">{warning}</p> : null}
                  </>
                ) : null}
              </div>
              {canCorrect ? (
                <Button variant="outline" className="h-11" aria-label={`Correggi ${row.name}`} onClick={() => { setEditing(row); setNewQty(String(currentAutoConfirmedQuantity(row)).replace(".", ",")); setReason(""); }}>
                  <Pencil className="mr-1 size-4" aria-hidden="true" />Correggi
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>

      <Sheet open={editing != null} onOpenChange={(open) => { if (!open && !save.isPending) setEditing(null); }}>
        <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto rounded-t-xl p-4 pt-5">
          {editing ? (
            <div className="mx-auto max-w-md space-y-3">
              <SheetHeader className="p-0 text-left">
                <SheetTitle>Correggi {editing.name}</SheetTitle>
                <SheetDescription>Registrata con {autoConfirmedQuantityLabel(editing)}. Indica la quantità arrivata davvero: il carico di prima resta scritto e si aggiunge una rettifica.</SheetDescription>
              </SheetHeader>
              <label className="block text-sm font-medium">
                Quantità arrivata{editing.unit ? ` (${editing.unit})` : ""}
                <Input className="mt-1 h-11" inputMode="decimal" value={newQty} onChange={(e) => setNewQty(e.target.value)} onFocus={(e) => e.currentTarget.select()} />
              </label>
              <label className="block text-sm font-medium">
                Motivo
                <Input className="mt-1 h-11" value={reason} maxLength={CORRECTION_REASON_MAX} placeholder="Es. una cassetta in meno" onChange={(e) => setReason(e.target.value)} />
              </label>
              <Button className="h-12 w-full font-bold" disabled={problem !== null || save.isPending} onClick={() => save.mutate()}>Salva correzione</Button>
              {problem ? <p className="text-xs text-muted-foreground">{problem}</p> : null}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </section>
  );
}
