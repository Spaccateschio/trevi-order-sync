import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";

import { useInventoryLocations } from "@/components/inventory/inventory-locations-manager";
import { activeCompany, companyBuys, useIdentity } from "@/hooks/use-identity";
import { supabase } from "@/integrations/supabase/client";
import { canChooseDestination, rememberDestination, rememberedDestination } from "@/lib/company-scope";
import { destinationOptions, productIdsInLocations, type ScopeHabitual } from "@/lib/location-scope";

const CHANGE_EVENT = "trevi-fruit-destination-change";
const NO_COMPANY = "00000000-0000-0000-0000-000000000000";
const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};

/**
 * Destinazione scelta dentro l'azienda attiva (secondo livello del selettore). Stesse letture di use-site-scope.ts,
 * con la sessione dell'utente: filtra soltanto ciò che si vede in Lista e Inventario, non scrive e non autorizza nulla.
 */
export function useDestinationScope() {
  const { data: identity } = useIdentity();
  const company = activeCompany(identity);
  const companyId = company && companyBuys(identity) ? company.companyId : null;
  const userId = identity?.userId ?? null;
  const locationsQuery = useInventoryLocations(companyId ?? NO_COMPANY);
  const locations = useMemo(() => (companyId ? locationsQuery.data ?? [] : []).filter((location) => location.status === "attivo"), [companyId, locationsQuery.data]);
  const hasLinked = locations.some((location) => location.destination_address_id);
  const names = useQuery({
    queryKey: ["site-scope-destinations", companyId],
    enabled: Boolean(companyId) && hasLinked,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("addresses").select("id, label")
        .eq("company_id", companyId!).is("customer_record_id", null).is("supplier_record_id", null).order("label");
      if (error) throw new Error(error.message);
      return (data ?? []) as { id: string; label: string | null }[];
    },
  });
  const options = useMemo(
    () => destinationOptions(locations, new Map((names.data ?? []).map((row) => [row.id, row.label ?? "Destinazione"]))),
    [locations, names.data],
  );
  const available = canChooseDestination(options);
  const validIds = useMemo(() => options.map((option) => option.id), [options]);
  const stored = useSyncExternalStore(
    subscribe,
    () => (userId && companyId ? rememberedDestination(userId, companyId, validIds) : null),
    () => null,
  );
  const selected = available ? options.find((option) => option.id === stored) ?? null : null;
  const habitual = useQuery({
    queryKey: ["site-scope-habitual", companyId],
    enabled: Boolean(companyId) && Boolean(selected),
    queryFn: async () => {
      const { data, error } = await supabase.from("product_habitual_locations").select("product_id, location_id").eq("company_id", companyId!).order("id");
      if (error) throw new Error(error.message);
      return (data ?? []) as ScopeHabitual[];
    },
  });
  const locationIds = useMemo(() => (selected ? selected.locationIds : null), [selected]);
  const productIds = useMemo(
    () => (selected && habitual.data ? productIdsInLocations(habitual.data, new Set(selected.locationIds)) : null),
    [selected, habitual.data],
  );
  const select = useCallback((destinationId: string | null) => {
    if (!userId || !companyId) return;
    rememberDestination(userId, companyId, destinationId);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, [userId, companyId]);
  const placeNames = useMemo(() => (selected ? locations.filter((location) => selected.locationIds.includes(location.id)).map((location) => location.name) : []), [selected, locations]);

  return { available, options, selected, select, locationIds, productIds, placeNames, companyName: company?.companyName ?? null };
}
