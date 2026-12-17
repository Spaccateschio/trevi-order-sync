import { useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { ADMIN_DASHBOARD_GRID_KEY, newerAdminLayout, resolveAdminLayout, type AdminLayout } from "@/lib/admin-dashboard-layout";

const LOCAL_KEY = "admin-dashboard-layout";
const deviceClassOf = () => (typeof window !== "undefined" && window.innerWidth < 640 ? "smartphone" : "desktop");

function readLocal(userId: string | null): { layout: unknown; at: number } {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(LOCAL_KEY) ?? "null");
    if (parsed && typeof parsed === "object" && (parsed as { userId?: unknown }).userId === userId) {
      const at = Number((parsed as { at?: unknown }).at);
      return { layout: parsed, at: Number.isFinite(at) ? at : 0 };
    }
  } catch {
    /* ignora */
  }
  return { layout: null, at: 0 };
}

/**
 * Ordine e riquadri nascosti della Dashboard amministratore, per persona e tipo di dispositivo
 * (user_grid_preferences + copia sul dispositivo, come le altre scelte di visualizzazione). Solo presentazione.
 */
export function useAdminDashboardLayout(userId: string | null | undefined) {
  const [saved, setSaved] = useState<unknown>(null);
  const touched = useRef(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    touched.current = false;
    setSaved(readLocal(userId).layout);
    void (async () => {
      const { data, error } = await supabase.from("user_grid_preferences").select("columns")
        .eq("user_id", userId).eq("device_class", deviceClassOf()).eq("grid_key", ADMIN_DASHBOARD_GRID_KEY).maybeSingle();
      if (error || !active || touched.current) return;
      setSaved(newerAdminLayout(readLocal(userId), data?.columns as { order?: unknown; hidden?: unknown; at?: unknown } | null | undefined));
    })();
    return () => { active = false; };
  }, [userId]);

  const setLayout = (next: AdminLayout) => {
    touched.current = true;
    setSaved(next);
    if (!userId) return;
    const value = { order: next.order, hidden: next.hidden, at: Date.now() };
    try {
      window.localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...value, userId }));
    } catch {
      /* ignora */
    }
    void supabase.from("user_grid_preferences")
      .upsert({ user_id: userId, grid_key: ADMIN_DASHBOARD_GRID_KEY, device_class: deviceClassOf(), columns: value as unknown as NonNullable<Json> },
        { onConflict: "user_id,grid_key,device_class" })
      .then(({ error }) => { if (error) console.error(error.message); });
  };

  return { layout: resolveAdminLayout(saved), setLayout };
}
