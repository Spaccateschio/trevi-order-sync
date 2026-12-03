import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Lightbulb } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { HOPPER_MANUAL_LABEL, hopperLit } from "@/lib/hoppers";
import { cn } from "@/lib/utils";

export type ItemHopper = { boardCode: string; hopperName: string; manualReason: string | null };

/**
 * Lampadina in Hub: per le righe degli ordini indicati dice quale tramoggia attiva le servirà.
 * Sola lettura (order_item_hoppers, stessa regola della porta di lettura); se la lettura fallisce
 * non si mostra nulla e la pagina continua a funzionare.
 */
export function useOrderItemHoppers(orderIds: string[]) {
  const ids = useMemo(() => [...new Set(orderIds)].sort(), [orderIds]);
  const query = useQuery({
    queryKey: ["order-item-hoppers", ids],
    enabled: ids.length > 0,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("order_item_hoppers", { _order_ids: ids });
      if (error) return [];
      return data ?? [];
    },
  });
  return useMemo(() => {
    const map = new Map<string, ItemHopper>();
    for (const row of query.data ?? []) map.set(row.item_id, { boardCode: row.board_code, hopperName: row.hopper_name, manualReason: row.manual_reason });
    return map;
  }, [query.data]);
}

/** Lampadina accesa con codice scheda; spenta con «manuale» se la riga va preparata a mano. */
export function HopperLight({ hopper, className }: { hopper: ItemHopper | undefined; className?: string }) {
  if (!hopper) return null;
  const lit = hopperLit(hopper);
  const reason = hopper.manualReason ? (HOPPER_MANUAL_LABEL[hopper.manualReason] ?? "da preparare a mano") : null;
  return (
    <span
      title={lit ? `Tramoggia ${hopper.hopperName}` : `Tramoggia ${hopper.hopperName}: manuale, ${reason}`}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 align-middle text-xs font-medium",
        lit ? "border-primary/50 bg-primary/15 text-foreground" : "border-border bg-muted text-muted-foreground",
        className,
      )}
    >
      <Lightbulb className={cn("size-3.5", lit ? "fill-primary text-primary" : "")} aria-hidden />
      <span>{hopper.boardCode}</span>
      {lit ? null : <span>· manuale</span>}
      <span className="sr-only">{lit ? `Tramoggia ${hopper.hopperName}` : `Tramoggia ${hopper.hopperName}, da preparare a mano`}</span>
    </span>
  );
}
