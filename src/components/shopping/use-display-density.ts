import { createContext, useContext, useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { newerDensityChoice, resolveDensity, type DisplayDensity } from "@/lib/display-density";

/** Le card leggono la densità da qui: senza un pannello che la imposta resta «Normale», cioè l'aspetto di sempre. */
export const DensityContext = createContext<DisplayDensity>("normal");
export const useDense = () => useContext(DensityContext) === "compact";
/** Scelta della densità per i menu «Visualizza dati» dei pannelli: null fuori da un pannello. */
export const DensityControlContext = createContext<{ density: DisplayDensity; setDensity: (next: DisplayDensity) => void } | null>(null);
/** Prezzi spenti per chi guarda (collaboratore): le card non mostrano prezzi né andamenti. Solo a schermo. */
export const PricesHiddenContext = createContext(false);

const LOCAL_KEY = "card-density";
const GRID_KEY = "card-densita";
const deviceClassOf = () => (typeof window !== "undefined" && window.innerWidth < 640 ? "smartphone" : "desktop");

function readLocal(): { density: unknown; at: number } {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(LOCAL_KEY) ?? "null");
    if (parsed && typeof parsed === "object") {
      const at = Number((parsed as { at?: unknown }).at);
      return { density: (parsed as { density?: unknown }).density, at: Number.isFinite(at) ? at : 0 };
    }
  } catch {
    /* ignora */
  }
  return { density: null, at: 0 };
}

/**
 * Densità scelta dall'utente, ricordata come le altre scelte di «Visualizza dati» (user_grid_preferences + copia sul dispositivo).
 * Finché l'utente non sceglie vale `fallback`: «Normale» nelle pagine vere, «Compatta» solo dove il chiamante lo chiede.
 */
export function useDisplayDensity(fallback: DisplayDensity = "normal") {
  const [saved, setSaved] = useState<unknown>(null);
  const touched = useRef(false);
  const account = useRef<{ userId: string; device: string } | null>(null);

  useEffect(() => {
    let active = true;
    setSaved(readLocal().density);
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId || !active) return;
      const device = deviceClassOf();
      account.current = { userId, device };
      const { data, error } = await supabase.from("user_grid_preferences").select("columns")
        .eq("user_id", userId).eq("device_class", device).eq("grid_key", GRID_KEY).maybeSingle();
      if (error || !active || touched.current) return;
      setSaved(newerDensityChoice(readLocal(), data?.columns as { density?: unknown; at?: unknown } | null | undefined));
    })();
    return () => { active = false; };
  }, []);

  const setDensity = (next: DisplayDensity) => {
    touched.current = true;
    setSaved(next);
    const at = Date.now();
    try {
      window.localStorage.setItem(LOCAL_KEY, JSON.stringify({ density: next, at }));
    } catch {
      /* ignora */
    }
    const who = account.current;
    if (!who) return;
    void supabase.from("user_grid_preferences")
      .upsert({ user_id: who.userId, grid_key: GRID_KEY, device_class: who.device, columns: { density: next, at } as unknown as NonNullable<Json> },
        { onConflict: "user_id,grid_key,device_class" })
      .then(({ error }) => { if (error) console.error(error.message); });
  };

  return { density: resolveDensity(saved, fallback), setDensity };
}
