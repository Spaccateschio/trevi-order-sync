import { useQuery } from "@tanstack/react-query";
import { ShoppingCart, X } from "lucide-react";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { ENTRY_CART_EVENT, draftProductCount, headerCartCount, headerCartLines, headerCartDone, type HeaderCartLine, type HeaderCartProduct, type HeaderCartOrderItem } from "@/lib/header-cart";
import { entryCartStorageKey } from "@/lib/local-entry-cart";
import { parseShoppingCurrent, shoppingCurrentOpensList } from "@/lib/shopping-current";
import { NEXT_PURCHASE } from "@/components/shopping/shopping-list-selection";
import { cn } from "@/lib/utils";
import { headerAttentionClass } from "./header-attention";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function readDraft(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: unknown; value?: unknown };
    return parsed.version === 1 ? parsed.value : null;
  } catch { return null; }
}

/** Numero del carrello, uguale in testata e nella Home: prodotti salvati ancora da inviare + bozze su questo dispositivo. Sola lettura. */
function useCartState(companyId: string | undefined, userId: string | undefined) {
  const current = useQuery({
    queryKey: ["shopping-current-list", companyId],
    enabled: Boolean(companyId),
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("shopping_current_list", { _company_id: companyId! });
      if (error) throw new Error(error.message);
      return parseShoppingCurrent(data);
    },
  });
  const openId = shoppingCurrentOpensList(current.data ?? null);
  const [draft, setDraft] = useState<unknown>(null);
  useEffect(() => {
    if (!companyId || !userId) { setDraft(null); return; }
    const key = entryCartStorageKey({ userId, companyId, area: "lista", referenceId: openId ?? NEXT_PURCHASE });
    const read = () => setDraft(readDraft(key));
    read();
    window.addEventListener(ENTRY_CART_EVENT, read);
    window.addEventListener("storage", read);
    return () => { window.removeEventListener(ENTRY_CART_EVENT, read); window.removeEventListener("storage", read); };
  }, [companyId, userId, openId]);
  const draftIds = Object.keys(draft && typeof draft === "object" ? ((draft as { edits?: Record<string, string> }).edits ?? {}) : {});
  // Solo se la bozza tocca righe della lista: quali hanno già una quantità salvata (per non contarle due volte).
  const saved = useQuery({
    queryKey: ["header-cart-saved", openId, draftIds.join(",")],
    enabled: Boolean(openId) && draftIds.length > 0,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("shopping_list_items").select("id").eq("list_id", openId!).gt("decided_quantity", 0).in("id", draftIds);
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => row.id);
    },
  });
  const toOrder = openId ? current.data?.toOrder ?? 0 : 0;
  return { count: headerCartCount(toOrder, draftProductCount(draft, new Set(saved.data ?? []))), openId, draft, current };
}

export function useCartCount(companyId: string | undefined, userId: string | undefined): number {
  return useCartState(companyId, userId).count;
}

/** Legge tutte le pagine, anche se il limite del servizio è più basso di quello richiesto. */
async function cartPages<T>(read: (start: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await read(rows.length);
    if (error) throw new Error(error.message);
    if (!data?.length) return rows;
    rows.push(...data);
  }
}

/** Carrello in alto: popup di sola lettura, senza cambiare pagina. */
export function HeaderCart({ companyId, userId, className }: { companyId: string | undefined; userId: string | undefined; className?: string }) {
  const { count, openId, draft, current } = useCartState(companyId, userId);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [companyId, userId]);
  const details = useQuery({
    queryKey: ["header-cart-lines", companyId, userId, openId, draft],
    enabled: open && Boolean(companyId) && current.isSuccess,
    staleTime: 0,
    queryFn: async () => {
      if (current.isError) throw new Error("Carrello non disponibile");
      const saved: HeaderCartLine[] = [];
      if (openId) {
        const [overview, metadata, orders] = await Promise.all([
          cartPages((start) => supabase.rpc("shopping_list_overview", { _list_id: openId }).order("item_id").range(start, start + 199)),
          cartPages((start) => supabase.from("shopping_list_items").select("id, product_id, decided_unit_code, excluded_at, manual_purchase_quantity, manual_purchase_done_at, shopping_list_item_suppliers(id, product_supplier_link_id, supplier_record_id, deselected_at)").eq("list_id", openId).order("id").range(start, start + 199)),
          cartPages((start) => supabase.from("purchase_orders").select("id, supplier_record_id, sent_at, status").eq("shopping_list_id", openId).neq("status", "annullato").order("id").range(start, start + 199)),
        ]);
        const orderItems: HeaderCartOrderItem[] = [];
        for (let offset = 0; offset < orders.length; offset += 100) {
          const group = orders.slice(offset, offset + 100);
          const rows = await cartPages((start) => supabase.from("purchase_order_items").select("id, order_id, product_id, source_assignment_id, product_supplier_link_id").in("order_id", group.map((order) => order.id)).order("id").range(start, start + 199));
          for (const row of rows) {
            const order = group.find((entry) => entry.id === row.order_id);
            if (order) orderItems.push({ ...row, supplier_record_id: order.supplier_record_id, sent: order.sent_at !== null || order.status !== "bozza" });
          }
        }
        const byId = new Map(metadata.map((row) => [row.id, row]));
        for (const row of overview) {
          const item = byId.get(row.item_id);
          if (!item || item.excluded_at || headerCartDone(item, orderItems)) continue;
          saved.push({ id: row.item_id, label: row.description ?? row.code, quantity: row.decided_quantity === null ? "" : String(row.decided_quantity), unitCode: item.decided_unit_code ?? row.unit_code });
        }
      }
      const value = draft as { catalogValues?: Record<string, unknown>; evalValues?: Record<string, unknown> } | null;
      const productIds = [...new Set([...Object.keys(value?.catalogValues ?? {}).map((key) => key.slice(key.indexOf(":") + 1)), ...Object.keys(value?.evalValues ?? {})])];
      const products: HeaderCartProduct[] = [];
      for (let offset = 0; offset < productIds.length; offset += 100) {
        products.push(...await cartPages((start) => supabase.from("products").select("id, code, description, danea_um").in("id", productIds.slice(offset, offset + 100)).order("id").range(start, start + 199)));
      }
      return headerCartLines(saved, draft, products).filter((line) => Number(line.quantity.replace(",", ".")) > 0);
    },
  });
  // Solo identità grafica: riavvia il distintivo all'aumento, mai a ogni render o diminuzione.
  const [motion, setMotion] = useState({ count, revision: 0 });
  if (motion.count !== count) {
    setMotion({ count, revision: motion.revision + (count > motion.count ? 1 : 0) });
  }
  if (!companyId) return null;
  const label = count === 0 ? "Carrello: nessun prodotto con quantità" : `Carrello: ${count} ${count === 1 ? "prodotto" : "prodotti"} con quantità`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" aria-label={label} title={label}
          className={cn("relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md p-0 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-primary", className)}>
          <ShoppingCart className={cn("h-5 w-5", headerAttentionClass(count))} aria-hidden="true" />
          {count > 0 ? <span key={`badge-${motion.revision}`} aria-hidden="true" className="header-cart-badge-motion absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-success px-1 text-[10px] font-bold leading-none text-success-foreground">{count > 99 ? "99+" : count}</span> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} aria-label="Articoli nel carrello" className="w-80 max-w-[calc(100vw_-_24px)] p-0">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
          <h2 className="text-sm font-semibold">Articoli nel carrello</h2>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Chiudi carrello" onClick={() => setOpen(false)}><X className="h-4 w-4" /></Button>
        </div>
        <div className="max-h-[min(60dvh,24rem)] overflow-y-auto overscroll-contain" aria-live="polite">
          {details.isError || current.isError ? <div className="space-y-2 p-3 text-sm"><p>Non riesco a leggere il carrello.</p><Button variant="outline" size="sm" onClick={() => { void current.refetch(); void details.refetch(); }}>Riprova</Button></div>
            : details.isPending ? <p className="p-3 text-sm text-muted-foreground">Carico gli articoli…</p>
            : details.data.length === 0 ? <p className="p-3 text-sm text-muted-foreground">Nessun articolo nel carrello.</p>
            : <ul className="divide-y">{details.data.map((line) => <li key={line.id} className="flex items-start justify-between gap-3 px-3 py-2.5"><span className="min-w-0 flex-1 break-words text-sm font-medium">{line.label}</span><span className="shrink-0 text-sm font-semibold tabular-nums">{line.quantity} {line.unitCode}</span></li>)}</ul>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
