import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShoppingCart } from "lucide-react";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { ENTRY_CART_EVENT, draftProductCount, headerCartCount } from "@/lib/header-cart";
import { entryCartStorageKey } from "@/lib/local-entry-cart";
import { parseShoppingCurrent, shoppingCurrentOpensList } from "@/lib/shopping-current";
import { NEXT_PURCHASE } from "@/components/shopping/shopping-list-selection";
import { cn } from "@/lib/utils";
import { headerAttentionClass } from "./header-attention";

function readDraft(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: unknown; value?: unknown };
    return parsed.version === 1 ? parsed.value : null;
  } catch { return null; }
}

/** Numero del carrello, uguale in testata e nella Home: prodotti salvati ancora da inviare + bozze su questo dispositivo. Sola lettura. */
export function useCartCount(companyId: string | undefined, userId: string | undefined): number {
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
  return headerCartCount(toOrder, draftProductCount(draft, new Set(saved.data ?? [])));
}

/** Carrello in alto: solo lettura. */
export function HeaderCart({ companyId, userId, className }: { companyId: string | undefined; userId: string | undefined; className?: string }) {
  const count = useCartCount(companyId, userId);
  // Solo identità grafica: riavvia il distintivo all'aumento, mai a ogni render o diminuzione.
  const [motion, setMotion] = useState({ count, revision: 0 });
  if (motion.count !== count) {
    setMotion({ count, revision: motion.revision + (count > motion.count ? 1 : 0) });
  }
  if (!companyId) return null;
  const label = count === 0 ? "Carrello: nessun prodotto con quantità" : `Carrello: ${count} ${count === 1 ? "prodotto" : "prodotti"} con quantità`;
  return (
    <Link to="/acquisti/lista-spesa" search={{ filtro: "con_quantita" }} aria-label={label} title={label}
      className={cn("relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-primary", className)}>
      <ShoppingCart className={cn("h-5 w-5", headerAttentionClass(count))} aria-hidden="true" />
      {count > 0 ? <span key={`badge-${motion.revision}`} aria-hidden="true" className="header-cart-badge-motion absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-success px-1 text-[10px] font-bold leading-none text-success-foreground">{count > 99 ? "99+" : count}</span> : null}
    </Link>
  );
}
