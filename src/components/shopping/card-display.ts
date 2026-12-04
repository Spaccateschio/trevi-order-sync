import { useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

/** «Visualizza dati»: decide solo cosa si vede dentro card e righe, mai quali prodotti né alcun dato salvato. */
export const DISPLAY_FIELDS = [
  ["photo", "Foto prodotto"],
  ["code", "Codice prodotto"],
  ["category", "Categoria"],
  ["lastCount", "Totale inventario"],
  ["stock", "Giacenza"],
  ["suggested", "Quantità suggerita"],
  ["toBuy", "Da acquistare"],
  ["quick", "Tasti rapidi +1/+3/+5/+10"],
  ["lockDate", "Data/ora conferma"],
  ["status", "Stato (Da valutare, In lista)"],
  ["suppliers", "Fornitore in alto"],
  ["b2b", "B2B / Non B2B"],
  ["price", "Prezzo acquisto"],
  ["purchaseUnit", "U.M. acquisto"],
  ["splits", "Ripartizioni fornitori"],
  ["conversion", "Conversione (2 casse ≈ 20 kg)"],
  ["assignStatus", "Stato assegnazione"],
] as const;

export type DisplayField = (typeof DISPLAY_FIELDS)[number][0];
export type DisplayPrefs = Record<DisplayField, boolean>;
export type DisplayView = "card" | "row";

export const ALL_VISIBLE: DisplayPrefs = Object.fromEntries(DISPLAY_FIELDS.map(([key]) => [key, true])) as DisplayPrefs;

/** Righe essenziali (Andrea 4/12): fornitore in alto, nome, stella, ⋮, prezzo, quantità e U.M.; il resto si accende dal menu. */
const ROW_ON: readonly DisplayField[] = ["suppliers", "price", "toBuy", "purchaseUnit", "b2b", "conversion"];
export const ROW_DEFAULT: DisplayPrefs = Object.fromEntries(DISPLAY_FIELDS.map(([key]) => [key, ROW_ON.includes(key)])) as DisplayPrefs;

export const displayDefaults = (view: DisplayView): DisplayPrefs => (view === "row" ? ROW_DEFAULT : ALL_VISIBLE);

/** Scelte salvate sopra le predefinite della vista; valori non booleani o voci sconosciute si ignorano. */
export function resolveDisplayPrefs(view: DisplayView, stored: unknown): DisplayPrefs {
  const next = { ...displayDefaults(view) };
  if (stored && typeof stored === "object") {
    for (const [key] of DISPLAY_FIELDS) {
      const value = (stored as Record<string, unknown>)[key];
      if (typeof value === "boolean") next[key] = value;
    }
  }
  return next;
}

/** Voci del menu: solo quelle che cambiano qualcosa nella vista; quantità e U.M. restano sempre nelle righe. */
const MENU_HIDDEN: Record<DisplayView, readonly DisplayField[]> = {
  card: ["stock", "b2b", "purchaseUnit", "conversion"],
  row: ["stock", "b2b", "purchaseUnit", "conversion", "toBuy"],
};
/** Voci che descrivono solo prodotti già in una Lista: sui prodotti non ancora in Lista non c'è nulla da mostrare o nascondere. */
const LIST_ONLY: readonly DisplayField[] = ["suggested", "lockDate", "status", "splits", "assignStatus"];
export type DisplayMenuContext = { listCards: boolean; readOnlyCards: boolean };
/** Il menu propone solo voci che cambiano davvero ciò che è a schermo: mai una casella senza effetto. */
export const menuDisplayFields = (view: DisplayView, context: DisplayMenuContext = { listCards: true, readOnlyCards: true }) =>
  DISPLAY_FIELDS.filter(([field]) => !MENU_HIDDEN[view].includes(field)
    && (context.listCards || !LIST_ONLY.includes(field))
    // «Da acquistare» si può nascondere solo dove non è il campo da compilare.
    && (field !== "toBuy" || (context.listCards && context.readOnlyCards)));
/** Compatibilità: voci del menu delle card. */
export const MENU_DISPLAY_FIELDS = menuDisplayFields("card");

const LEGACY_KEY = "shopping-list-card-display";
const localKey = (view: DisplayView) => `shopping-list-display:${view}`;
const gridKey = (view: DisplayView) => `lista-spesa-${view}`;
const deviceClassOf = () => (typeof window !== "undefined" && window.innerWidth < 640 ? "smartphone" : "desktop");

/** Copia sul dispositivo: { visibility, at } (formato vecchio = sole scelte, at 0). */
function readLocal(view: DisplayView): { visibility: unknown; at: number } {
  try {
    const saved = window.localStorage.getItem(localKey(view)) ?? (view === "card" ? window.localStorage.getItem(LEGACY_KEY) : null);
    const parsed: unknown = saved ? JSON.parse(saved) : null;
    if (parsed && typeof parsed === "object" && "visibility" in parsed) {
      const at = Number((parsed as { at?: unknown }).at);
      return { visibility: (parsed as { visibility: unknown }).visibility, at: Number.isFinite(at) ? at : 0 };
    }
    return { visibility: parsed, at: 0 };
  } catch {
    return { visibility: null, at: 0 };
  }
}

/** Vince la scelta più recente tra dispositivo e account: un salvataggio lento non riporta indietro le scelte. */
export function newerDisplayChoice(local: { visibility: unknown; at: number }, stored: { visibility?: unknown; at?: unknown } | null | undefined): unknown {
  if (!stored?.visibility) return local.visibility;
  const storedAt = Number(stored.at);
  if (local.visibility && local.at >= (Number.isFinite(storedAt) ? storedAt : 0)) return local.visibility;
  return stored.visibility;
}

/**
 * Scelte separate per Card e Righe, ricordate per utente (user_grid_preferences, come l'Inventario)
 * con copia sul dispositivo per l'apertura immediata. Sola presentazione: nessun dato operativo scritto.
 */
export function useCardDisplay(view: DisplayView) {
  const [all, setAll] = useState<Record<DisplayView, DisplayPrefs>>({ card: ALL_VISIBLE, row: ROW_DEFAULT });
  const touched = useRef<Record<DisplayView, boolean>>({ card: false, row: false });
  const account = useRef<{ userId: string; device: string } | null>(null);
  // Salvataggi in fila: l'ultimo scelto è sempre l'ultimo scritto.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    setAll({ card: resolveDisplayPrefs("card", readLocal("card").visibility), row: resolveDisplayPrefs("row", readLocal("row").visibility) });
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId || !active) return;
      const device = deviceClassOf();
      account.current = { userId, device };
      const { data, error } = await supabase.from("user_grid_preferences").select("grid_key, columns")
        .eq("user_id", userId).eq("device_class", device).in("grid_key", [gridKey("card"), gridKey("row")]);
      if (error || !active) return;
      setAll((current) => {
        const next = { ...current };
        for (const v of ["card", "row"] as const) {
          const stored = data?.find((r) => r.grid_key === gridKey(v))?.columns as { visibility?: unknown; at?: unknown } | null | undefined;
          if (!touched.current[v]) next[v] = resolveDisplayPrefs(v, newerDisplayChoice(readLocal(v), stored));
        }
        return next;
      });
    })();
    return () => { active = false; };
  }, []);

  const update = (next: DisplayPrefs) => {
    touched.current[view] = true;
    setAll((current) => ({ ...current, [view]: next }));
    const at = Date.now();
    try {
      window.localStorage.setItem(localKey(view), JSON.stringify({ visibility: next, at }));
    } catch {
      /* ignora */
    }
    const who = account.current;
    if (!who) return;
    queue.current = queue.current.then(() => supabase.from("user_grid_preferences")
      .upsert({ user_id: who.userId, grid_key: gridKey(view), device_class: who.device, columns: { visibility: next, at } as unknown as NonNullable<Json> },
        { onConflict: "user_id,grid_key,device_class" })
      .then(({ error }) => { if (error) console.error(error.message); }));
  };
  const prefs = all[view];
  const defaults = displayDefaults(view);
  const changed = menuDisplayFields(view).filter(([field]) => prefs[field] !== defaults[field]).length;
  return { prefs, changed, setField: (key: DisplayField, value: boolean) => update({ ...prefs, [key]: value }), reset: () => update(defaults) };
}
